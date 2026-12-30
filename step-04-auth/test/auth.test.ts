import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";
import { BASE, claimsOf, connect, newConnectedUser, signUp } from "./auth.ts";

const LIST_TOOLS = {
	jsonrpc: "2.0",
	id: 1,
	method: "tools/list",
	params: {
		_meta: {
			"io.modelcontextprotocol/protocolVersion": "2026-07-28",
			"io.modelcontextprotocol/clientInfo": { name: "auth-test", version: "1.0.0" },
			"io.modelcontextprotocol/clientCapabilities": {},
		},
	},
};

function mcp(token?: string): Promise<Response> {
	const headers: Record<string, string> = {
		"Content-Type": "application/json",
		Accept: "application/json, text/event-stream",
		"MCP-Protocol-Version": "2026-07-28",
		"Mcp-Method": "tools/list",
		// Real clients always send Host; on localhost the MCP handler checks it (DNS rebinding protection).
		Host: "localhost:8787",
	};
	if (token !== undefined) headers.Authorization = `Bearer ${token}`;
	return exports.default.fetch(`${BASE}/mcp`, { method: "POST", headers, body: JSON.stringify(LIST_TOOLS) });
}

describe("/mcp needs a signed-in caller", () => {
	it("answers 401 without a token, pointing to the discovery document", async () => {
		const res = await mcp();
		expect(res.status).toBe(401);
		const challenge = res.headers.get("WWW-Authenticate") ?? "";
		expect(challenge).toContain("Bearer");
		expect(challenge).toContain(`${BASE}/.well-known/oauth-protected-resource`);
	});

	it("refuses a made-up token", async () => {
		expect((await mcp("not-a-real-token")).status).toBe(401);
	});

	it("will not issue a token for a server it doesn't protect", async () => {
		const { cookie } = await signUp("Other Audience");
		await expect(connect(cookie, undefined, "https://some-other-server.example/mcp")).rejects.toThrow(/invalid_target/);
	});

	it("refuses a real token whose audience is not this server's /mcp", async () => {
		const { cookie } = await signUp("No Audience");
		// Without `resource` the server issues an opaque token (not a JWT), good only for its
		// own userinfo endpoint. It is a real, valid token, but not one for /mcp.
		const token = await connect(cookie, undefined, null);
		expect(token.split(".").length).not.toBe(3);
		expect((await mcp(token)).status).toBe(401);
	});

	it("serves a caller whose token names this server, their user and their company", async () => {
		const user = await newConnectedUser("Ayesha");
		const claims = claimsOf(user.token);
		expect(claims.sub).toBe(user.userId);
		expect(claims.aud).toContain(`${BASE}/mcp`);
		const res = await mcp(user.token);
		expect(res.status).toBe(200);
		const body = (await res.json()) as { result?: { tools: unknown[] } };
		expect(body.result?.tools.length).toBeGreaterThan(0);
	});
});
