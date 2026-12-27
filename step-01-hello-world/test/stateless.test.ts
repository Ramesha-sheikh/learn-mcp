import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";

const PROTOCOL_VERSION = "2026-07-28";

/**
 * Sends one MCP tools/call request the way a 2026-07-28 client does: no session and no
 * initialize handshake, so every request carries its own envelope in `_meta` and headers.
 */
async function callTool(name: string, args: Record<string, unknown>): Promise<unknown> {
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
					"io.modelcontextprotocol/clientInfo": { name: "stateless-test", version: "1.0.0" },
					"io.modelcontextprotocol/clientCapabilities": {},
				},
			},
		}),
	});
	expect(response.status).toBe(200);
	const message = (await response.json()) as { result?: unknown; error?: unknown };
	expect(message.error).toBeUndefined();
	return message.result;
}

describe("the server is stateless", () => {
	it("answers 20 concurrent greet calls, each with its own name", async () => {
		const names = Array.from({ length: 20 }, (_, i) => `Customer ${i + 1}`);

		// Start all 20 at once, so the requests overlap inside the same Worker.
		const results = await Promise.all(names.map((name) => callTool("greet", { name })));

		results.forEach((result, i) => {
			// Each caller must get its own greeting, never another caller's.
			expect(result).toMatchObject({
				structuredContent: { greeting: `Hello, ${names[i]}! Welcome to Stockroom.` },
			});
		});
	});

	it("answers 20 concurrent greet calls from older (2025-11-25) clients too", async () => {
		// Many clients, including the MCP Inspector today, still speak the older protocol.
		// On that path each request connects the server to its own transport, so a server
		// shared between requests is refused while it is still serving another one.
		const names = Array.from({ length: 20 }, (_, i) => `Shop ${i + 1}`);

		const greetings = await Promise.all(
			names.map(async (name) => {
				const response = await exports.default.fetch("https://example.com/mcp", {
					method: "POST",
					headers: {
						"Content-Type": "application/json",
						Accept: "application/json, text/event-stream",
						"MCP-Protocol-Version": "2025-11-25",
					},
					body: JSON.stringify({
						jsonrpc: "2.0",
						id: 1,
						method: "tools/call",
						params: { name: "greet", arguments: { name } },
					}),
				});
				expect(response.status).toBe(200);
				// The older path answers as a server-sent event: one "data:" line holding the JSON.
				const text = await response.text();
				const data = text.split("\n").find((line) => line.startsWith("data: "));
				expect(data).toBeDefined();
				const message = JSON.parse((data ?? "").slice("data: ".length)) as {
					result?: { structuredContent?: { greeting?: string } };
				};
				return message.result?.structuredContent?.greeting;
			}),
		);

		greetings.forEach((greeting, i) => {
			expect(greeting).toBe(`Hello, ${names[i]}! Welcome to Stockroom.`);
		});
	});

	it("returns a recoverable error for an unknown time zone", async () => {
		const result = await callTool("get_time", { timezone: "Mars/City" });
		expect(result).toMatchObject({ isError: true });
		expect(JSON.stringify(result)).toContain("Asia/Karachi");
	});
});
