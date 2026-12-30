import { exports } from "cloudflare:workers";
import { expect } from "vite-plus/test";

// Tests run with BETTER_AUTH_URL = http://localhost:8787 (see cloudflare.config.ts).
export const BASE = "http://localhost:8787";
// Like claude.ai's own callback: a web client must use an https redirect.
const REDIRECT_URI = "https://client.example.test/callback";

/** One test user who has connected a test app: the token goes in `Authorization: Bearer`. */
export type TestUser = { email: string; userId: string; orgId: string; cookie: string; token: string };

function call(path: string, init: RequestInit = {}): Promise<Response> {
	const headers = new Headers(init.headers);
	// Better Auth refuses browser-style requests from other origins.
	headers.set("Origin", BASE);
	return exports.default.fetch(`${BASE}${path}`, { ...init, headers, redirect: "manual" });
}

const json = (body: unknown): RequestInit => ({
	method: "POST",
	headers: { "Content-Type": "application/json" },
	body: JSON.stringify(body),
});

async function pkce(): Promise<{ verifier: string; challenge: string }> {
	const verifier = crypto.randomUUID() + crypto.randomUUID();
	const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
	const challenge = btoa(String.fromCharCode(...new Uint8Array(digest)))
		.replace(/\+/g, "-")
		.replace(/\//g, "_")
		.replace(/=+$/, "");
	return { verifier, challenge };
}

/** Signs up a new user (which also creates their personal company) and returns the session cookie. */
export async function signUp(name: string): Promise<{ email: string; userId: string; cookie: string }> {
	const email = `${name.toLowerCase().replace(/\W+/g, "-")}-${crypto.randomUUID().slice(0, 8)}@example.test`;
	// A random password made fresh for each test user, used nowhere else.
	const password = crypto.randomUUID();
	const res = await call("/api/auth/sign-up/email", json({ name, email, password }));
	expect(res.status, await res.clone().text()).toBe(200);
	const body = (await res.json()) as { user: { id: string } };
	const cookie = (res.headers.getSetCookie?.() ?? [res.headers.get("set-cookie") ?? ""])
		.map((c) => c.split(";")[0])
		.join("; ");
	return { email, userId: body.user.id, cookie };
}

/** Registers a public test client (no secret), as an MCP client without a CIMD URL would. */
async function registerClient(): Promise<string> {
	const res = await call(
		"/api/auth/oauth2/register",
		json({
			client_name: "Test client",
			redirect_uris: [REDIRECT_URI],
			token_endpoint_auth_method: "none",
			grant_types: ["authorization_code", "refresh_token"],
			response_types: ["code"],
		}),
	);
	const text = await res.text();
	expect([200, 201], text).toContain(res.status);
	return (JSON.parse(text) as { client_id: string }).client_id;
}

/**
 * The whole connect flow a client runs, done by code: authorize (signed in already),
 * allow on the consent step, then trade the code for an access token bound to /mcp.
 */
export async function connect(
	cookie: string,
	scope = "openid profile email offline_access notes:read notes:write",
	// null leaves `resource` out, as an old client might.
	resource: string | null = `${BASE}/mcp`,
): Promise<string> {
	const clientId = await registerClient();
	const { verifier, challenge } = await pkce();
	const params = new URLSearchParams({
		response_type: "code",
		client_id: clientId,
		redirect_uri: REDIRECT_URI,
		scope,
		state: crypto.randomUUID(),
		code_challenge: challenge,
		code_challenge_method: "S256",
	});
	if (resource !== null) params.set("resource", resource);
	const authorize = await call(`/api/auth/oauth2/authorize?${params}`, { headers: { Cookie: cookie } });
	let next = authorize.headers.get("Location") ?? "";
	expect(next, `authorize answered ${authorize.status}: ${await authorize.text()}`).not.toBe("");

	// Signed in already, so the server sends the browser to the consent page with a signed query.
	if (new URL(next, BASE).pathname === "/consent") {
		const consent = await call(
			"/api/auth/oauth2/consent",
			{
				...json({ accept: true, oauth_query: new URL(next, BASE).search.slice(1) }),
				headers: { "Content-Type": "application/json", Cookie: cookie },
			},
		);
		const text = await consent.text();
		expect(consent.status, text).toBe(200);
		next = (JSON.parse(text) as { url?: string; redirect_uri?: string }).url ?? "";
	}
	const code = new URL(next, BASE).searchParams.get("code");
	expect(code, `no code in ${next}`).toBeTruthy();

	const tokenRes = await call("/api/auth/oauth2/token", {
		method: "POST",
		headers: { "Content-Type": "application/x-www-form-urlencoded" },
		body: new URLSearchParams({
			grant_type: "authorization_code",
			code: code ?? "",
			redirect_uri: REDIRECT_URI,
			client_id: clientId,
			code_verifier: verifier,
			...(resource !== null && { resource }),
		}),
	});
	const tokenText = await tokenRes.text();
	expect(tokenRes.status, tokenText).toBe(200);
	return (JSON.parse(tokenText) as { access_token: string }).access_token;
}

/** Reads the claims of a JWT without checking it (the server checks it; tests only look). */
export function claimsOf(token: string): Record<string, unknown> {
	const payload = token.split(".")[1] ?? "";
	return JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/"))) as Record<string, unknown>;
}

/** A brand-new user with their own company, connected through the full OAuth flow. */
export async function newConnectedUser(name: string): Promise<TestUser> {
	const { email, userId, cookie } = await signUp(name);
	const token = await connect(cookie);
	const orgId = claimsOf(token).org_id;
	expect(typeof orgId).toBe("string");
	return { email, userId, orgId: orgId as string, cookie, token };
}
