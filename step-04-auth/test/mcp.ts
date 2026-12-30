import { exports } from "cloudflare:workers";
import { expect } from "vite-plus/test";
import { BASE, newConnectedUser, type TestUser } from "./auth.ts";

// Every /mcp call in these tests is made by a real signed-in test user, with a real
// access token from the full OAuth flow. Each test file gets its own user, made on
// first use; actAs() switches to another one (for the cross-user tests).
let current: Promise<TestUser> | undefined;

/** Makes every later call in this test file come from `user`. */
export function actAs(user: TestUser): void {
	current = Promise.resolve(user);
}

/** The headers every /mcp request carries: the caller's token, and Host as real clients send it. */
export async function authHeaders(): Promise<Record<string, string>> {
	current ??= newConnectedUser("Default Test User");
	const user = await current;
	return { Authorization: `Bearer ${user.token}`, Host: "localhost:8787" };
}

const PROTOCOL_VERSION = "2026-07-28";

/** A tool result as the tests read it. */
export type ToolResult = {
	isError?: boolean;
	content?: Array<{ type: string; text?: string }>;
	structuredContent?: Record<string, unknown>;
};

const ENVELOPE = {
	"io.modelcontextprotocol/protocolVersion": PROTOCOL_VERSION,
	"io.modelcontextprotocol/clientInfo": { name: "notes-test", version: "1.0.0" },
	"io.modelcontextprotocol/clientCapabilities": {},
};

/** Sends any 2026-07-28 request to /mcp and returns the raw response. */
export async function send(method: string, params: Record<string, unknown>, name?: string): Promise<Response> {
	const headers: Record<string, string> = {
		...(await authHeaders()),
		"Content-Type": "application/json",
		Accept: "application/json, text/event-stream",
		"MCP-Protocol-Version": PROTOCOL_VERSION,
		"Mcp-Method": method,
	};
	// Mcp-Name repeats the tool or prompt name, or the resource URI, so a gateway can route on it.
	if (name !== undefined) headers["Mcp-Name"] = name;
	return exports.default.fetch(`${BASE}/mcp`, {
		method: "POST",
		headers,
		body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: { ...params, _meta: ENVELOPE } }),
	});
}

/** Sends one request and returns its JSON-RPC message: a result or an error. */
export async function rpc<T = Record<string, unknown>>(
	method: string,
	params: Record<string, unknown>,
	name?: string,
): Promise<{ result?: T; error?: { code: number; message: string } }> {
	const response = await send(method, params, name);
	expect(response.status).toBe(200);
	return (await response.json()) as { result?: T; error?: { code: number; message: string } };
}

/**
 * Sends one MCP tools/call request the way a 2026-07-28 client does: no session and no
 * initialize handshake, so every request carries its own envelope in `_meta` and headers.
 */
export async function callTool(name: string, args: Record<string, unknown>): Promise<ToolResult> {
	const response = await exports.default.fetch(`${BASE}/mcp`, {
		method: "POST",
		headers: {
			...(await authHeaders()),
			"Content-Type": "application/json",
			Accept: "application/json, text/event-stream",
			"MCP-Protocol-Version": PROTOCOL_VERSION,
			"Mcp-Method": "tools/call",
			"Mcp-Name": name,
		},
		body: JSON.stringify({
			jsonrpc: "2.0",
			id: 1,
			method: "tools/call",
			params: {
				name,
				arguments: args,
				_meta: {
					"io.modelcontextprotocol/protocolVersion": PROTOCOL_VERSION,
					"io.modelcontextprotocol/clientInfo": { name: "notes-test", version: "1.0.0" },
					"io.modelcontextprotocol/clientCapabilities": {},
				},
			},
		}),
	});
	expect(response.status).toBe(200);
	const message = (await response.json()) as { result?: ToolResult; error?: unknown };
	expect(message.error).toBeUndefined();
	return message.result ?? {};
}

/** The text a tool returned, joined into one string. */
export function textOf(result: ToolResult): string {
	return (result.content ?? []).map((part) => part.text ?? "").join("\n");
}
