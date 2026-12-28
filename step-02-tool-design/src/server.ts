import { McpServer } from "@modelcontextprotocol/server";
import { registerCreateNote } from "./tools/create-note.ts";
import { registerDeleteNote } from "./tools/delete-note.ts";
import { registerGetNote } from "./tools/get-note.ts";
import { registerListNotes } from "./tools/list-notes.ts";

/**
 * The factory: builds a brand-new MCP server, with its tools, for one request.
 * Nothing here is shared between requests; the notes themselves live in Workers KV.
 */
export function createServer(): McpServer {
	const server = new McpServer({ name: "learn-mcp-step-02", version: "0.1.0" });
	registerListNotes(server);
	registerGetNote(server);
	registerCreateNote(server);
	registerDeleteNote(server);
	return server;
}
