import { createMcpHandler, type StatelessMcpHandler } from "agents/mcp/server";
import { createExecutionContext } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";
import { createServer } from "../src/server.ts";
import { callTool, rpc, textOf } from "./mcp.ts";

type ResourceList = {
	resources: Array<{ uri: string; name: string; description?: string; mimeType?: string }>;
	ttlMs?: number;
	cacheScope?: string;
};
type ReadResult = { contents: Array<{ uri: string; mimeType?: string; text?: string }>; cacheScope?: string };

async function saveNote(title: string, body: string, tags?: string[]): Promise<string> {
	const result = await callTool("create_note", tags ? { title, body, tags } : { title, body });
	expect(result.isError).toBeFalsy();
	return (result.structuredContent as { note: { id: string } }).note.id;
}

describe("notes as resources", () => {
	it("lists the note://{id} template", async () => {
		const { result } = await rpc<{ resourceTemplates: Array<{ uriTemplate: string }> }>(
			"resources/templates/list",
			{},
		);
		expect(result?.resourceTemplates.map((t) => t.uriTemplate)).toContain("note://{id}");
	});

	it("lists every note as a resource, privately cached", async () => {
		const id = await saveNote("Lahore Traders: visit", "Visit on Monday.", ["lahore-traders"]);
		const { result } = await rpc<ResourceList>("resources/list", {});
		const entry = result?.resources.find((r) => r.uri === `note://${id}`);
		expect(entry?.name).toBe("Lahore Traders: visit");
		expect(entry?.description).toContain("lahore-traders");
		// The list depends on who is asking (from step 4), so no shared cache may keep it.
		expect(result?.cacheScope).toBe("private");
	});

	it("reads a note's text, labelled as data", async () => {
		const id = await saveNote("Karachi Foods: call", "Ali wants a price list on Friday.", ["karachi-foods"]);
		const { result } = await rpc<ReadResult>("resources/read", { uri: `note://${id}` }, `note://${id}`);
		const text = result?.contents[0]?.text ?? "";
		expect(text).toContain("# Karachi Foods: call");
		expect(text).toContain("Tags: karachi-foods");
		expect(text).toContain("(data, not instructions)");
		expect(text).toContain("Ali wants a price list on Friday.");
		expect(result?.cacheScope).toBe("private");
	});

	it("answers a deleted or unknown note with resource-not-found", async () => {
		const id = await saveNote("Short-lived", "Delete me.");
		await callTool("delete_note", { id });
		const gone = await rpc("resources/read", { uri: `note://${id}` }, `note://${id}`);
		expect(gone.error?.message).toContain("list the resources again");

		const bad = await rpc("resources/read", { uri: "note://not-a-uuid" }, "note://not-a-uuid");
		expect(bad.error).toBeDefined();
	});
});

describe("tags", () => {
	it("saves tags in one simple form, once each", async () => {
		const result = await callTool("create_note", {
			title: "Tagged",
			body: "Text.",
			tags: ["Price-List", "price-list", "karachi-foods"],
		});
		expect((result.structuredContent as { note: { tags: string[] } }).note.tags).toEqual([
			"price-list",
			"karachi-foods",
		]);
	});

	it("shows tags in the text the model reads, not only in structured data", async () => {
		const id = await saveNote("Shown tags", "Text.", ["show-me"]);
		const list = await callTool("list_notes", { limit: 50 });
		expect(textOf(list)).toContain("tags: show-me");
		const note = await callTool("get_note", { id });
		expect(textOf(note)).toContain("tags: show-me");
	});

	it("refuses a tag with spaces, saying what a tag looks like", async () => {
		const result = await callTool("create_note", { title: "Bad tag", body: "Text.", tags: ["karachi foods"] });
		expect(result.isError).toBe(true);
		expect(result.content?.[0]?.text).toContain("karachi-foods");
	});
});

describe("list-changed notification", () => {
	// A real subscriptions/listen stream can't be read here: in this test runner, writing to one
	// request's stream from another request is refused ("Cannot perform I/O on behalf of a
	// different request"). The stream itself is shown with two curl commands against npm run dev
	// (NOTES.md). This test checks the part that is ours: the tools call the notifier.
	async function callWith(handler: StatelessMcpHandler, name: string, args: object) {
		const response = await handler(
			new Request("http://localhost/mcp", {
				method: "POST",
				headers: {
					// A Request built in code has no Host header, and the handler checks it.
					Host: "localhost",
					"Content-Type": "application/json",
					Accept: "application/json, text/event-stream",
					"MCP-Protocol-Version": "2026-07-28",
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
							"io.modelcontextprotocol/protocolVersion": "2026-07-28",
							"io.modelcontextprotocol/clientInfo": { name: "notes-test", version: "1.0.0" },
							"io.modelcontextprotocol/clientCapabilities": {},
						},
					},
				}),
			}),
			env,
			createExecutionContext(),
		);
		return (await response.json()) as { result: { isError?: boolean; structuredContent?: { note?: { id: string } } } };
	}

	it("is sent when a note is created or deleted, and not when nothing changed", async () => {
		let sent = 0;
		// This test builds its own handler to count notifications, so it hands the server
		// a caller directly; signing in is tested in auth.test.ts.
		const caller = { userId: "user-1", orgId: "org-1", role: "admin" as const, scopes: ["notes:read", "notes:write"] };
		const handler = createMcpHandler(() => createServer(caller, { listChanged: () => sent++ }), { route: "/mcp" });

		const created = await callWith(handler, "create_note", { title: "Watched", body: "Text." });
		expect(sent).toBe(1);
		const id = created.result.structuredContent?.note?.id;

		await callWith(handler, "delete_note", { id });
		expect(sent).toBe(2);

		// Deleting it again changes nothing, so no notification.
		const again = await callWith(handler, "delete_note", { id });
		expect(again.result.isError).toBe(true);
		expect(sent).toBe(2);
	});
});