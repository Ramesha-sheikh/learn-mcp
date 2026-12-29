/**
 * What a tool calls after it changes the list of notes.
 *
 * The tools don't know about the MCP handler: index.ts passes this in when it builds
 * the server, so the tools stay easy to test and the handler stays in one place.
 */
export interface NotesChanges {
	/** Tell clients that the list of note resources has changed (a note was created or deleted). */
	listChanged(): void;
}

/** For servers built outside the handler, such as in a test: nobody is listening. */
export const noNotifications: NotesChanges = { listChanged: () => {} };
