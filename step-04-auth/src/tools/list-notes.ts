import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { type Caller, NOTES_READ } from "../auth/caller.ts";
import { listNotes, NoteSummary } from "../notes/store.ts";
import { missingScope, toolError } from "./errors.ts";

const ListNotesInput = z.object({
	limit: z
		.number()
		.int()
		.min(1)
		.max(50)
		.default(20)
		.describe("How many notes to return, from 1 to 50. Defaults to 20."),
	cursor: z
		.string()
		.min(1)
		.max(500)
		.optional()
		.describe("Leave out for the first page. To get the next page, pass the nextCursor from the last result."),
});

const ListNotesOutput = z.object({
	notes: z.array(NoteSummary).describe("The notes on this page: ID, title and creation time, newest first within the page."),
	count: z.number().int().describe("How many notes are on this page."),
	nextCursor: z
		.string()
		.nullable()
		.describe("Pass this as cursor to get the next page, or null when there are no more notes."),
});

export function registerListNotes(server: McpServer, caller: Caller): void {
	server.registerTool(
		"list_notes",
		{
			title: "List my notes",
			description:
				"List the signed-in user's own saved notes (nobody else's): each note's ID, title, tags and when it was created, newest first within each page. When nextCursor is not null, later pages hold more notes, and they may include newer ones. Use it to see what notes exist, to find the notes with a tag, or to find a note's ID before reading or deleting it. It does not show a note's full text: use get_note for that.",
			inputSchema: ListNotesInput,
			outputSchema: ListNotesOutput,
			annotations: {
				readOnlyHint: true,
				destructiveHint: false,
				idempotentHint: true,
				openWorldHint: false,
			},
		},
		async ({ limit, cursor }) => {
			const denied = missingScope(caller, NOTES_READ);
			if (denied) return denied;
			let page: Awaited<ReturnType<typeof listNotes>>;
			try {
				page = await listNotes(caller, limit, cursor);
			} catch {
				// An expired or edited cursor also lands here; starting again always works.
				return toolError(
					"The notes could not be listed just now. Try again in a moment, or call list_notes without a cursor to start from the first page.",
				);
			}
			const { notes, nextCursor } = page;
			const output = { notes, count: notes.length, nextCursor };
			const lines = notes.map(
				(n) => `- ${n.title} (id ${n.id}, ${n.createdAt}, tags: ${n.tags.length ? n.tags.join(", ") : "none"})`,
			);
			const text =
				notes.length === 0
					? "There are no notes yet. Use create_note to save one."
					: `${notes.length} note(s):\n${lines.join("\n")}${nextCursor ? "\nMore notes exist: call list_notes again with the nextCursor." : ""}`;
			return { content: [{ type: "text", text }], structuredContent: output };
		},
	);
}
