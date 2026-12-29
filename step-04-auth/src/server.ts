import { McpServer } from "@modelcontextprotocol/server";
import { type NotesChanges, noNotifications } from "./notes/changes.ts";
import { registerSummarizeNotes } from "./prompts/summarize-notes.ts";
import { registerNoteResources } from "./resources/notes.ts";
import { registerCreateNote } from "./tools/create-note.ts";
import { registerDeleteNote } from "./tools/delete-note.ts";
import { registerGetNote } from "./tools/get-note.ts";
import { registerListNotes } from "./tools/list-notes.ts";

/**
 * The factory: builds a brand-new MCP server, with its tools, resources and prompt, for one request.
 * Nothing here is shared between requests; the notes themselves live in Workers KV.
 */
export function createServer(changes: NotesChanges = noNotifications): McpServer {
	const server = new McpServer(
		{ name: "learn-mcp-step-04", version: "0.1.0" },
		{
			// How long a client may reuse a saved copy of each list or read, and who may share it.
			// Notes change whenever someone saves or deletes one, so their list and contents are
			// kept briefly and only by the client that asked ("private"); from step 4 each user
			// has their own notes, so a shared cache must never hand one user's notes to another.
			cacheHints: {
				"resources/list": { ttlMs: 10_000, cacheScope: "private" },
				"resources/read": { ttlMs: 60_000, cacheScope: "private" },
				// The tool and template lists are the same for every caller until the next deploy.
				"tools/list": { ttlMs: 300_000, cacheScope: "public" },
				"resources/templates/list": { ttlMs: 300_000, cacheScope: "public" },
				"prompts/list": { ttlMs: 300_000, cacheScope: "public" },
			},
		},
	);
	registerListNotes(server);
	registerGetNote(server);
	registerCreateNote(server, changes);
	registerDeleteNote(server, changes);
	registerNoteResources(server);
	registerSummarizeNotes(server);
	return server;
}
