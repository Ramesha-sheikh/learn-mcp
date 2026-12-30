import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { NotesChanges } from "../notes/changes.ts";
import { type Caller, NOTES_WRITE } from "../auth/caller.ts";
import { deleteNote, NoteId } from "../notes/store.ts";
import { missingScope, noteNotFound, storageUnavailable } from "./errors.ts";

const DeleteNoteInput = z.object({ id: NoteId });

const DeleteNoteOutput = z.object({
	id: z.string().describe("The ID of the note that was deleted."),
	deleted: z.literal(true).describe("Always true: the note is gone."),
});

export function registerDeleteNote(server: McpServer, caller: Caller, changes: NotesChanges): void {
	server.registerTool(
		"delete_note",
		{
			title: "Delete a note",
			description:
				"Delete one saved account note for good, by its ID. It cannot be undone. Use it only when the user clearly asks to delete or remove a note. If you don't have the note's ID, call list_notes first.",
			inputSchema: DeleteNoteInput,
			outputSchema: DeleteNoteOutput,
			annotations: {
				readOnlyHint: false,
				// It removes data, so hosts should ask the user before calling it.
				destructiveHint: true,
				// Deleting the same note twice leaves the same result: the note is gone.
				idempotentHint: true,
				openWorldHint: false,
			},
		},
		async ({ id }) => {
			const denied = missingScope(caller, NOTES_WRITE);
			if (denied) return denied;
			let deleted: boolean;
			try {
				deleted = await deleteNote(caller, id);
			} catch {
				return storageUnavailable();
			}
			if (!deleted) return noteNotFound(id, ", so nothing was deleted");
			// The note's resource is gone, so tell listening clients the list changed.
			changes.listChanged();
			return {
				content: [{ type: "text", text: `Deleted note ${id}.` }],
				structuredContent: { id, deleted: true as const },
			};
		},
	);
}
