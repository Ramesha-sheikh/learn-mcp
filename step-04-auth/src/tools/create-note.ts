import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { NotesChanges } from "../notes/changes.ts";
import { type Caller, NOTES_WRITE } from "../auth/caller.ts";
import { createNote, Note, Tag } from "../notes/store.ts";
import { missingScope, storageUnavailable } from "./errors.ts";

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
	tags: z
		.array(Tag)
		.max(5)
		.default([])
		.describe(
			'Up to 5 optional tags that group the note, for example ["karachi-foods", "price-list"]. Leave it out if none fit.',
		),
});

const CreateNoteOutput = z.object({ note: Note });

export function registerCreateNote(server: McpServer, caller: Caller, changes: NotesChanges): void {
	server.registerTool(
		"create_note",
		{
			title: "Save a new note",
			description:
				"Save a new account note with a title, text and optional tags, for example after a sales call. Use it when the user asks you to note, save, write down or remember something. Each call saves a separate new note and returns its ID. It does not change an existing note.",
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
		async ({ title, body, tags }) => {
			const denied = missingScope(caller, NOTES_WRITE);
			if (denied) return denied;
			let note: Note;
			try {
				// Repeated tags are saved once.
				note = await createNote(caller, title, body, [...new Set(tags)]);
			} catch {
				return storageUnavailable();
			}
			// A new note is a new resource, so tell listening clients the list changed.
			changes.listChanged();
			return {
				content: [{ type: "text", text: `Saved note "${note.title}" with ID ${note.id}.` }],
				structuredContent: { note },
			};
		},
	);
}
