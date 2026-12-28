/**
 * ❌ A DELIBERATELY BAD tool, kept only for the comparison in DESIGN-COMPARISON.md.
 * It is never registered: src/server.ts does not import this file, so no client ever sees it.
 *
 * It does the same job as create_note, but breaks every rule the real tools follow:
 * a vague name, no description, a loose schema, read and write mixed in one tool,
 * no annotations, no structured output and errors the model can't act on.
 */
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

export function registerBadNotesTool(server: McpServer): void {
	server.registerTool(
		// Vague name: "data" says nothing about notes, and no user ever says "data".
		"data",
		{
			// No title and no description: the model must guess what this tool is for.
			inputSchema: z.object({
				// A free-text "mode" mixes reading, writing and deleting in one tool,
				// so the host can't tell which calls are safe.
				mode: z.string(),
				// One untyped blob for everything: no limits, no meaning, no hints.
				stuff: z.string(),
			}),
			// No annotations: hosts must assume the worst and ask before every call.
		},
		async ({ mode, stuff }) => {
			if (mode !== "add") {
				// An error with no next step: the model can't tell what "mode" should be.
				return { isError: true, content: [{ type: "text", text: "bad input" }] };
			}
			// Bare "ok": no ID, so the model can't read or delete the note it just made,
			// and no structured content for a widget to use. (It doesn't even save anything.)
			void stuff;
			return { content: [{ type: "text", text: "ok" }] };
		},
	);
}
