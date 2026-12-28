import { exports } from "cloudflare:workers";
import { expect } from "vite-plus/test";

const PROTOCOL_VERSION = "2026-07-28";

/** A tool result as the tests read it. */
export type ToolResult = {
	isError?: boolean;
	content?: Array<{ type: string; text?: string }>;
	structuredContent?: Record<string, unknown>;
};

/**
 * Sends one MCP tools/call request the way a 2026-07-28 client does: no session and no
 * initialize handshake, so every request carries its own envelope in `_meta` and headers.
 */
export async function callTool(name: string, args: Record<string, unknown>): Promise<ToolResult> {
	const response = await exports.default.fetch("https://example.com/mcp", {
		method: "POST",
		headers: {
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
