# A bad tool and a good tool

The same job, saving a note, designed two ways. The bad version is in [`src/bad-design/bad-notes-tool.ts`](src/bad-design/bad-notes-tool.ts) and is never registered. The good version is [`src/tools/create-note.ts`](src/tools/create-note.ts), one of the four notes tools the server offers.

The model never reads the code. It decides which tool to call, and with what arguments, only from the name, the description and the input schema. So every difference below changes how often the model gets the call right.

| | ❌ Bad: `data` | ✅ Good: `create_note` | Why the good one is called correctly more often |
| --- | --- | --- | --- |
| Name | `data` | `create_note` | Clients such as claude.ai search tool names for the user's words. A user says "save a note", never "data", so `data` may never be found. |
| Description | None | Says what it does, when to use it ("note, save, write down or remember"), what it returns (the new ID) and what it does not do (change an existing note) | Without a description the model guesses. With one, it knows when to pick this tool and when to pick a sibling instead. |
| Input schema | `mode: string`, `stuff: string`, no limits, no descriptions | `title` (1 to 100 characters) and `body` (1 to 2,000), each with a description and an example | The model can't know that `mode` must be `"add"`, so its first call often fails. Tight, described fields make the first call right, and bad input is refused before any work is done. |
| One job per tool | Reading, writing and deleting are all behind `mode` | Four tools, one job each | A host can't let a safe read through and ask before a delete when both are the same tool. |
| Annotations | None | `readOnlyHint: false`, `destructiveHint: false`, `idempotentHint: false` (and `delete_note` is `destructiveHint: true`) | Without hints the host must assume the worst and ask before every call, so users learn to click "yes" without reading. |
| Result | `"ok"` | Text such as `Saved note "Karachi Foods" with ID …`, plus `structuredContent` with the whole note | With no ID the model can't read or delete the note it just made. Structured content lets a widget show the note later (step 9). |
| Errors | `"bad input"` | Names the field and the limit, or the next step ("Call list_notes to see the notes that exist") | A vague error leaves the model stuck or retrying the same mistake. A clear one lets it fix the call on its own. |

## What this shows

Good tool design is the interface of an MCP server. The model only has the name, the description and the schema to go on, so each one is a prompt: name tools the way users talk, say when to use and not use each tool, keep inputs tight, give one job to each tool, mark what is safe, and return something the model can use next.
