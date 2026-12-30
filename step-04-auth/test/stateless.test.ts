import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";
import { BASE } from "./auth.ts";
import { authHeaders, callTool } from "./mcp.ts";

type Note = { id: string; title: string };

describe("the server is stateless", () => {
	it("handles 20 concurrent create_note calls, each getting back its own note", async () => {
		const titles = Array.from({ length: 20 }, (_, i) => `Customer ${i + 1}`);

		// Start all 20 at once, so the requests overlap inside the same Worker.
		const created = await Promise.all(
			titles.map((title) => callTool("create_note", { title, body: `Notes for ${title}` })),
		);
		const notes = created.map((result) => (result.structuredContent as { note: Note }).note);
		notes.forEach((note, i) => expect(note.title).toBe(titles[i]));

		// Every note was stored in KV, not in memory: read them all back at once.
		const read = await Promise.all(notes.map((note) => callTool("get_note", { id: note.id })));
		read.forEach((result, i) => {
			expect((result.structuredContent as { note: Note }).note.title).toBe(titles[i]);
		});
	});

	it("handles 20 concurrent calls from older (2025-11-25) clients too", async () => {
		// Many clients, including the MCP Inspector today, still speak the older protocol.
		// On that path a server shared between requests is refused while it is busy.
		const titles = Array.from({ length: 20 }, (_, i) => `Shop ${i + 1}`);
		const auth = await authHeaders();

		const savedTitles = await Promise.all(
			titles.map(async (title) => {
				const response = await exports.default.fetch(`${BASE}/mcp`, {
					method: "POST",
					headers: {
						...auth,
						"Content-Type": "application/json",
						Accept: "application/json, text/event-stream",
						"MCP-Protocol-Version": "2025-11-25",
					},
					body: JSON.stringify({
						jsonrpc: "2.0",
						id: 1,
						method: "tools/call",
						params: { name: "create_note", arguments: { title, body: "text" } },
					}),
				});
				expect(response.status).toBe(200);
				// The older path answers as a server-sent event: one "data:" line holding the JSON.
				const data = (await response.text()).split("\n").find((line) => line.startsWith("data: "));
				const message = JSON.parse((data ?? "").slice("data: ".length)) as {
					result?: { structuredContent?: { note?: Note } };
				};
				return message.result?.structuredContent?.note?.title;
			}),
		);

		savedTitles.forEach((title, i) => expect(title).toBe(titles[i]));
	});
});
