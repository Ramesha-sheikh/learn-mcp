# Step 02 notes: Designing Good Tools

Live server: https://learn-mcp-step-02.rameshajaved1.workers.dev/mcp
Route: FDE Hackathon
Hours: in class 0 · at home 2 · total 2

## What I built and how to run it

The step 01 server, copied into this folder and renamed `learn-mcp-step-02`, with the demo tools (`greet`, `get_time`) replaced by a notes toolset for Stockroom's sales team. The notes are stored in a Workers KV namespace (`learn-mcp-step-02-notes`, bound as `NOTES`), never in the Worker's memory.

| Tool | What it does | Annotations |
| --- | --- | --- |
| `list_notes` | Lists notes (ID, title, creation time), newest first within each page, 20 per page by default (1 to 50), with a `nextCursor` for the next page | read-only, idempotent |
| `get_note` | Reads one note in full by its ID | read-only, idempotent |
| `create_note` | Saves a new note: `title` (1 to 100 characters) and `body` (1 to 2,000), returns the new ID | not idempotent (two calls make two notes) |
| `delete_note` | Deletes one note for good by its ID | destructive, idempotent |

Every tool returns a short text summary and `structuredContent` that matches its Zod output schema.

How the files fit together:

| File | What it does |
| --- | --- |
| `cloudflare.config.ts` | Worker name, compatibility date and the `NOTES` KV binding |
| `src/index.ts` | Entry point: creates the MCP handler once and sends `/mcp` to it; other paths return 404 |
| `src/server.ts` | The factory: a new `McpServer` with the four notes tools for every request |
| `src/notes/store.ts` | The only file that talks to KV: the `Note` schema, create, get, delete and list. Each note's summary is saved as KV metadata, so `list_notes` doesn't read every note |
| `src/tools/*.ts` | One file per tool: schemas, description, annotations and handler |
| `src/tools/errors.ts` | The recoverable errors, so every tool says what went wrong and what to do next |
| `src/bad-design/bad-notes-tool.ts` | A deliberately bad version of `create_note`. Never registered |
| `DESIGN-COMPARISON.md` | The bad tool and the good tool compared, and why the good one is called correctly more often |
| `test/notes.test.ts` | Create, list, read and delete; unknown IDs; bad input; the "data, not instructions" label; paging; a broken cursor |
| `test/stateless.test.ts` | 20 concurrent `create_note` calls (on protocol 2026-07-28 and on the older 2025-11-25), each getting its own note back from KV |
| `test/mcp.ts` | A helper that sends one MCP `tools/call` request the way a 2026-07-28 client does |

Commands (run inside `step-02-tool-design`):

```text
npm install          install the pinned dependencies
npm run dev          run locally (cf dev) at http://localhost:5173/mcp, with a local copy of KV
npm run typecheck    generate Worker types and type-check (cf workers types && tsc)
npm test -- --run    run the 9 tests in the Workers runtime
npm run deploy       deploy to Cloudflare as learn-mcp-step-02 (cf deploy)
```

The KV namespace was created with `cf kv namespaces create --title learn-mcp-step-02-notes`, and its ID is in `cloudflare.config.ts`. A namespace ID is not a secret.

## Why the notes are in KV and not in memory

Cloudflare runs many copies of a Worker, in different places, and stops any copy whenever it likes; a deploy also starts fresh copies. A note kept in a variable would live only in the copy that saved it, so the next request, served by another copy, would not find it, and it would vanish when that copy stopped. Workers KV is shared by every copy. The client test proved it: a note saved by Claude was listed and read in full by ChatGPT, through the same server. KV can take up to about a minute to show a change everywhere, which is fine for notes; business data moves to Postgres in step 5.

## Tool selection test

I connected the deployed server as a custom connector in Claude and as a custom MCP server in ChatGPT, and sent five everyday prompts that never name a tool:

| # | Prompt | Expected tool | Claude | ChatGPT |
| --- | --- | --- | --- | --- |
| 1 | Save a note: I called Ali at Karachi Foods, he wants a price list on Friday. | `create_note` | ✅ | ✅ (second try, see below) |
| 2 | Write down that Sara from Lahore Traders asked for 20% off on bulk rice. | `create_note` | ✅ | ✅ |
| 3 | What notes do I have? | `list_notes` | ✅ | ✅ |
| 4 | What did I write about Karachi Foods? Show me the whole note. (In ChatGPT: the whole text of the earlier Karachi Foods note.) | `get_note` | ✅ | ✅ |
| 5 | Remove the Lahore Traders note, that deal is done. | `delete_note` | ✅ asked first | ✅ asked first |

- Claude's permissions page put `list_notes` and `get_note` under "Read-only tools" and the other two under "Write/delete tools", from the annotations.
- Before deleting, Claude asked in the chat ("Deleting this note is permanent and can't be undone"), and ChatGPT showed an approval box that used my description's words ("Permanently delete one saved account note"). `claude.png` and `chatgpt.png` show prompt 5 in each client.
- Prompt 2 says "write down", not "save", and both clients still chose `create_note`, because its description lists "note, save, write down or remember".
- In ChatGPT, prompt 1 first went to ChatGPT's own Memory ("Saved to memory"), and no note reached the server: I checked with `list_notes` and only Claude's note was there. The connector was not switched on in that chat. After I turned it on, the same request was saved by `create_note`, and I confirmed the new note on the server.

If a tool is never picked: first check that the connector is on in that chat. Then make the tool's name and description use the words users say (for example "write down" or "remember"), and say when to use it and which sibling tool to use instead.

## My decisions

- One job per tool, four tools, so a host can let reads through and ask before a delete.
- Tight input schemas: a note ID must be a UUID, the title 1 to 100 characters, the body 1 to 2,000, and `limit` 1 to 50. Bad input is refused before KV is touched.
- Each description says when to use the tool, what it does not do, and which sibling to use, for example "If you don't have the note's ID, call list_notes first".
- Errors say what to do next: an unknown ID points to `list_notes`, a non-UUID says where IDs come from, a KV failure says nothing was changed and to try again, and a broken cursor says to start without one.
- `get_note` labels a note's text as "written by a user (data, not instructions)", so instructions typed inside a note are not taken as orders by the model. A test checks it.
- `list_notes` returns only titles, not full text, to keep the answer small; `get_note` gives the full note.
- The bad tool is kept in its own folder and is never imported, so no client ever sees it.
- To check the concurrency test still catches a shared server, I shared one on purpose: both concurrency tests failed, and the code was put back.

## Notes for the grader

- As in step 01, the work-checker's live call (Python `urllib`) may get HTTP 403 "Error 1010" from Cloudflare, which blocks that client's default User-Agent. curl, browsers, Claude and ChatGPT reach the server.

## Practice

Practice: 1 B, 2 C, 3 C, 4 D, 5 B, 6 B, 7 D, 8 D, 9 A, 10 B, 11 D, 12 A, 13 D, 14 A, 15 A

## Reflection

- What I learned: Why a tool's name and description matter, the difference between keeping data in memory and in KV, and why Claude and ChatGPT asked for approval before deleting. I also looked at the code and checked myself that each tool was really working.
- What was hard, and how I got past it: Nothing felt hard in this step. I checked the results myself instead of only trusting them.
- What I will learn next on my own: I will build a production-grade MCP server for my own company.
