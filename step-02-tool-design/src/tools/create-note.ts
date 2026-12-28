import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { createNote, Note } from "../notes/store.ts";
import { storageUnavailable } from "./errors.ts";

const CreateNoteInput = z.object({
	title: z
		.string()
		.trim()
		.min(1)
		.max(100)
		.describe('A short title, up to 100 characters, for example "Karachi Foods: price list".'),
	body: z
		.string()
		.trim()
		.min(1)
		.max(2000)
		.describe(
			'The note\'s text, up to 2,000 characters, for example "Called Ali, he wants a price list on Friday."',
		),
});

const CreateNoteOutput = z.object({ note: Note });

export function registerCreateNote(server: McpServer): void {
	server.registerTool(
		"create_note",
		{
			title: "Save a new note",
			description:
				"Save a new account note with a title and text, for example after a sales call. Use it when the user asks you to note, save, write down or remember something. Each call saves a separate new note and returns its ID. It does not change an existing note.",
			inputSchema: CreateNoteInput,
			outputSchema: CreateNoteOutput,
			annotations: {
				readOnlyHint: false,
				destructiveHint: false,
				// Calling it twice saves two notes, so a repeat is not harmless.
				idempotentHint: false,
				openWorldHint: false,
			},
		},
		async ({ title, body }) => {
			let note: Note;
			try {
				note = await createNote(title, body);
			} catch {
				return storageUnavailable();
			}
			return {
				content: [{ type: "text", text: `Saved note "${note.title}" with ID ${note.id}.` }],
				structuredContent: { note },
			};
		},
	);
}
