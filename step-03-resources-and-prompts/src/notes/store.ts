import { env } from "cloudflare:workers";
import { z } from "zod";

// A tag groups notes, for example by customer ("karachi-foods") or topic ("price-list").
// Kept short and in one simple form, so the same tag is always spelled the same way.
export const Tag = z
	.string()
	.trim()
	.toLowerCase()
	.regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, {
		error: "A tag uses lowercase letters, digits and single hyphens, such as karachi-foods.",
	})
	.max(30)
	.describe("A short label, such as karachi-foods or price-list.");

// One schema for a note, used by every tool's output schema and by the store.
export const Note = z.object({
	id: z.string().describe("The note's ID. Pass it to get_note or delete_note."),
	title: z.string().describe("A short title for the note."),
	body: z.string().describe("The note's text, written by a user."),
	// Notes saved before tags existed have none, so they read as an empty list.
	tags: z.array(z.string()).default([]).describe("The note's tags, possibly none."),
	createdAt: z.string().describe("When the note was created, in ISO 8601 format (UTC)."),
});
export type Note = z.infer<typeof Note>;

// What list_notes and resources/list show for each note: enough to choose one, without its full text.
// The tags are kept here too, so notes can be filtered by tag without reading each one.
export const NoteSummary = Note.pick({ id: true, title: true, tags: true, createdAt: true });
export type NoteSummary = z.infer<typeof NoteSummary>;

// IDs are random UUIDs, so the schema can reject anything else before KV is touched.
export const NoteId = z
	.uuid({ error: "This is not a note ID. Note IDs come from list_notes or create_note." })
	.describe("The note's ID, as returned by list_notes or create_note.");

const KEY_PREFIX = "note:";
const keyFor = (id: string): string => `${KEY_PREFIX}${id}`;

/**
 * Saves a new note. The summary is stored as KV metadata, so list_notes can show
 * titles without reading every note.
 */
export async function createNote(title: string, body: string, tags: string[] = []): Promise<Note> {
	const note: Note = { id: crypto.randomUUID(), title, body, tags, createdAt: new Date().toISOString() };
	const summary: NoteSummary = { id: note.id, title: note.title, tags: note.tags, createdAt: note.createdAt };
	await env.NOTES.put(keyFor(note.id), JSON.stringify(note), { metadata: summary });
	return note;
}

/** Returns the note, or null when no note has this ID. */
export async function getNote(id: string): Promise<Note | null> {
	const stored = await env.NOTES.get(keyFor(id), "json");
	if (stored === null) return null;
	// Parse what KV returns instead of trusting it: a bad record fails here, clearly.
	return Note.parse(stored);
}

/** Deletes the note. Returns false when no note had this ID. */
export async function deleteNote(id: string): Promise<boolean> {
	const key = keyFor(id);
	if ((await env.NOTES.get(key)) === null) return false;
	await env.NOTES.delete(key);
	return true;
}

/**
 * Summaries of every note, newest first, for resources/list, which has no paging of its own
 * here. Capped, so a huge store can't make one response too big for a client.
 */
export async function listAllNotes(max = 200): Promise<NoteSummary[]> {
	const all: NoteSummary[] = [];
	let cursor: string | undefined;
	do {
		const page = await listNotes(Math.min(100, max - all.length), cursor);
		all.push(...page.notes);
		cursor = page.nextCursor ?? undefined;
	} while (cursor && all.length < max);
	return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** One page of note summaries, newest first within the page, and a cursor for the next page. */
export async function listNotes(
	limit: number,
	cursor?: string,
): Promise<{ notes: NoteSummary[]; nextCursor: string | null }> {
	const page = await env.NOTES.list<NoteSummary>({ prefix: KEY_PREFIX, limit, cursor });
	const notes = page.keys
		.map((key) => key.metadata)
		.filter((summary): summary is NoteSummary => NoteSummary.safeParse(summary).success)
		.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
	return { notes, nextCursor: page.list_complete ? null : page.cursor };
}
