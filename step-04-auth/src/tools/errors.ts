/**
 * Recoverable tool errors. Each one says what went wrong and what the model can do next,
 * instead of passing on a raw exception the model can't act on.
 */
import { type Caller, hasScope, NOTES_WRITE } from "../auth/caller.ts";

type ToolError = { isError: true; content: [{ type: "text"; text: string }] };

export function toolError(text: string): ToolError {
	return { isError: true, content: [{ type: "text", text }] };
}

/**
 * The user didn't approve this for the app (for example only notes:read was given,
 * and this tool changes notes). Returns null when the scope is there.
 */
export function missingScope(caller: Caller, scope: string): ToolError | null {
	if (hasScope(caller, scope)) return null;
	const what = scope === NOTES_WRITE ? "save or delete notes" : "read notes";
	return toolError(
		`Forbidden (403): this app was not given permission to ${what} (scope ${scope}). Ask the user to reconnect the app and allow it. Retrying will not help.`,
	);
}

/** No note has this ID: point the model to list_notes, where the real IDs are. */
export function noteNotFound(id: string, action = ""): ToolError {
	return toolError(
		`No note has the ID ${id}${action}. Call list_notes to see the notes that exist and their IDs.`,
	);
}

/** Workers KV failed or returned a bad record. Usually brief, so a retry is the next step. */
export function storageUnavailable(): ToolError {
	return toolError(
		"The notes storage could not be reached just now, so nothing was changed. Try the same call again in a moment.",
	);
}
