import { requireMcpAuth } from "@better-auth/mcp";
import { createMcpHandler } from "agents/mcp/server";
import { createServer } from "./server.ts";
import { createAuth, mcpResource } from "./auth/auth.ts";
import { callerFrom, NotAMemberError, resolveCaller, toAuthInfo } from "./auth/caller.ts";
import { consentPage, pagesScript, signInPage } from "./auth/pages.ts";

// Created once, when the Worker starts. The handler holds no request data:
// for every request it calls the factory, which builds a fresh server for that
// request's verified caller (passed in as authInfo below).
//
// The tools that change notes call `listChanged`, which publishes
// notifications/resources/list_changed through the handler's notifier. It only reaches
// clients holding a subscriptions/listen stream open on this same handler, in this same
// copy of the Worker; other clients see the change when their cached list expires (ttlMs).
const mcpHandler = createMcpHandler(
	(ctx) => createServer(callerFrom(ctx.authInfo), { listChanged: () => mcpHandler.notify.resourcesChanged() }),
	{ route: "/mcp" },
);

/** A JSON-RPC error with an HTTP status, the shape MCP clients expect from /mcp. */
function forbidden(message: string): Response {
	return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32003, message } }, { status: 403 });
}

/**
 * /mcp is only for signed-in callers. requireMcpAuth checks the access token's
 * signature, issuer, audience (this server's /mcp, so a token for another server is
 * refused) and expiry. With no token or a bad one it answers 401 with a
 * WWW-Authenticate header that points the client to the discovery document, which
 * is how Claude and ChatGPT know where to send the user to sign in.
 */
async function serveMcp(request: Request, env: Env): Promise<Response> {
	const auth = createAuth(env);
	const protectedHandler = requireMcpAuth(
		auth,
		async (req, claims) => {
			let caller;
			try {
				caller = await resolveCaller(env.AUTH_DB, claims);
			} catch (error) {
				if (error instanceof NotAMemberError) {
					return forbidden("You are no longer a member of this company. Ask its admin, or reconnect the app.");
				}
				throw error;
			}
			const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
			return mcpHandler.fetch(req, { authInfo: toAuthInfo(token, claims, caller) });
		},
		{
			resource: mcpResource(env),
			// The OAuth server lives under /api/auth, so its tokens are issued from there.
			issuer: `${env.BETTER_AUTH_URL}/api/auth`,
		},
	);
	return protectedHandler(request);
}

export default {
	async fetch(request, env): Promise<Response> {
		const { pathname } = new URL(request.url);
		if (pathname === "/mcp") return serveMcp(request, env);
		// The pages a person sees while connecting an app.
		if (pathname === "/sign-in" && request.method === "GET") return signInPage();
		if (pathname === "/consent" && request.method === "GET") return consentPage();
		if (pathname === "/auth-pages.js" && request.method === "GET") return pagesScript();
		// Better Auth: sign-in, the OAuth server (/api/auth/oauth2/...), its keys, and
		// the discovery documents clients read after a 401 (/.well-known/...).
		if (pathname.startsWith("/api/auth/") || pathname.startsWith("/.well-known/")) {
			return createAuth(env).handler(request);
		}
		return new Response("Not found. This server's MCP endpoint is /mcp.", { status: 404 });
	},
} satisfies ExportedHandler<Env>;
