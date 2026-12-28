/**
 * Recoverable tool errors. Each one says what went wrong and what the model can do next,
 * instead of passing on a raw exception the model can't act on.
 */
type ToolError = { isError: true; content: [{ type: "text"; text: string }] };

export function toolError(text: string): ToolError {
	return { isError: true, content: [{ type: "text", text }] };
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
