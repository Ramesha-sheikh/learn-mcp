# Step 03 notes: Resources and Prompts

Live server: https://learn-mcp-step-03.rameshajaved1.workers.dev/mcp
Route: FDE Hackathon
Hours: in class 0 · at home 7 · total 7

## What I built and how to run it

The step 02 notes server, copied into this folder and renamed `learn-mcp-step-03`, with its own Workers KV namespace (`learn-mcp-step-03-notes`, bound as `NOTES`), so step 02's notes are never touched. The same notes are now reachable in all three MCP ways:

| Primitive | Name | Who picks it | What it does |
| --- | --- | --- | --- |
| Tools | `list_notes`, `get_note`, `create_note`, `delete_note` | The model | List, read, save and delete notes (from step 02). `create_note` now takes up to 5 optional tags, such as `karachi-foods` |
| Resource template | `note://{id}` | The app or the user | `resources/list` lists every note (title, tags, date); `resources/read` returns one note's text as Markdown, labelled as data written by a user |
| Prompt | `summarize_notes` (optional `tag`) | The user | Writes a request to summarize all notes, or one tag's notes, and tells the model to use the notes tools |

When `create_note` or `delete_note` changes the list of notes, the server publishes `notifications/resources/list_changed` through the handler's notifier (`mcpHandler.notify.resourcesChanged()`). A failed delete changes nothing and sends nothing.

Caching (the 2026-07-28 `ttlMs` and `cacheScope` fields): the note list is kept for 10 seconds and a note's text for 60 seconds, both `private`, because they change often and, from step 4, depend on who asks. The tool, template and prompt lists are the same for everyone until the next deploy, so they are `public` for 5 minutes.

Run it: `npm install`, `npm run dev`, then `npm test` (21 tests in the Workers runtime).

## The list-changed notification and its limit

The notification only reaches a client that holds a `subscriptions/listen` stream open **on the same handler, in the same copy of the Worker** that handled the change. The handler's notifier is an in-memory bus inside one Worker isolate, and Cloudflare runs many isolates in many places, so a client connected to another copy never hears it.

That is fine for this step: every client re-fetches the list once its `ttlMs` (10 seconds) runs out, so it sees the new note soon anyway. Delivering the notice to every copy needs one shared place that all copies talk to, which a Durable Object gives in step 11.

I watched it arrive with two curl commands against `npm run dev`. Terminal 1 holds a listen stream open:

```text
curl -sN -X POST http://localhost:8787/mcp -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" -H "MCP-Protocol-Version: 2026-07-28" -H "Mcp-Method: subscriptions/listen" -d "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"subscriptions/listen\",\"params\":{\"notifications\":{\"resourcesListChanged\":true},\"_meta\":{\"io.modelcontextprotocol/protocolVersion\":\"2026-07-28\",\"io.modelcontextprotocol/clientInfo\":{\"name\":\"curl\",\"version\":\"1\"},\"io.modelcontextprotocol/clientCapabilities\":{}}}}"
```

Terminal 2 creates a note while it is open:

```text
curl -s -X POST http://localhost:8787/mcp -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" -H "MCP-Protocol-Version: 2026-07-28" -H "Mcp-Method: tools/call" -H "Mcp-Name: create_note" -d "{\"jsonrpc\":\"2.0\",\"id\":2,\"method\":\"tools/call\",\"params\":{\"name\":\"create_note\",\"arguments\":{\"title\":\"Curl test\",\"body\":\"While listening.\"},\"_meta\":{\"io.modelcontextprotocol/protocolVersion\":\"2026-07-28\",\"io.modelcontextprotocol/clientInfo\":{\"name\":\"curl\",\"version\":\"1\"},\"io.modelcontextprotocol/clientCapabilities\":{}}}}"
```

Terminal 1 then printed `notifications/subscriptions/acknowledged` followed by `notifications/resources/list_changed`.

The automated test can't hold a real stream open: in the Vitest Workers runner, writing to one request's stream from another request is refused ("Cannot perform I/O on behalf of a different request"). So `test/resources.test.ts` checks the part that is ours instead: create sends one notification, delete sends one, and a delete that finds nothing sends none. I removed the call from `create_note` on purpose and the test failed, so it really checks it.

## Why prompts are rarely used, and how a skill differs

An MCP prompt is a message template that the **user** has to find and pick, usually from a slash or "+" menu, before the conversation starts. That is why few servers ship them today:

- **Someone has to remember it.** The model never picks a prompt on its own, so if the user doesn't know `summarize_notes` exists, it never runs.
- **Clients show them differently, or not at all.** Some put prompts in a menu, some don't show them yet, so the same prompt doesn't work the same way everywhere.
- **It is fixed text.** A prompt only writes a request; it can't bring files or steps with it, and the work still depends on the model reading it well.

A **skill served over MCP** (step 10) does the same job, sharing a repeatable way of working, the other way round:

| | MCP prompt | Skill over MCP (step 10) |
| --- | --- | --- |
| Who picks it | The user, from a menu | The model, when the task matches the skill's description (the user can still ask for it) |
| When it loads | Only when the user runs it, as the first message | Only its short description is loaded at first; the full instructions load when the model needs them |
| What it carries | One message template | Instructions plus any files it needs, served as `skill://` resources |
| Across clients | Depends on each client's prompt menu | Read through `resources/read`, which every client that supports resources can do |

So for Stockroom, "summarize the week's notes" would work better as a skill that the model loads whenever a manager asks for a summary, in any words, without needing to know a menu exists. This step keeps one small prompt to learn the primitive.

## Testing in the clients

Deployed as `learn-mcp-step-03` (version `3c623f1b`), with its own KV namespace. One demo note is saved there: "Karachi Foods: weekly call", tagged `karachi-foods` and `price-list`.

**MCP Inspector (2.20.0), against the live URL.** Everything works there:

- `inspector-connected.png`: connected, with `tools/list`, `prompts/list` and `resources/templates/list` all OK.
- `inspector-resource.png`: the note listed under URIs, the `note://{id}` template under Templates, and the note read with `resources/read`, showing its tags and the "data, not instructions" label.
- `inspector-prompt.png`: `prompts/get summarize_notes` returning the request that tells the model to use `list_notes` and `get_note`.

**claude.ai (28 December 2026).** The connector connects, but claude.ai doesn't show this server's resources or prompts yet:

- In the "+" menu, Plugins, Connectors, "Stockroom Notes Step 03" is only an on/off switch, with no list of notes to attach.
- Typing `/summ` shows no "Summarize my notes" in the slash menu (`claude-no-prompt-menu.png`).

So in Claude the same notes are reached through the tools. I turned the step 02 connector off first, because both servers have tools with the same names and Claude could have picked the wrong one. `claude.png` shows Claude answering "Summarize my notes tagged karachi-foods" with the Step 03 tools.

**ChatGPT (28 December 2026).** The "+" menu lists "Stockroom Notes Step 03" as a connector to pick, but shows no notes to attach and no "Summarize my notes" prompt, so in ChatGPT too the notes are reached through the tools. My first two tries answered "follow up Friday, 1 January: send Ali the price list", which isn't in any step 03 note: it came from ChatGPT's own Memory of a step 02 note and from earlier answers in the same chat, and no tool was called. When I named the connector ("Use the Stockroom Notes Step 03 connector: call list_notes, then …"), ChatGPT called `list_notes` on step 03 and reported the right title, tags (`karachi-foods`, `price-list`) and text (`chatgpt.png`). Its first follow-up item ("Friday, send Ali the price list") still came from that earlier chat, not from the note, so I check a client's answer against the server's data rather than trusting it. Next time I would start a fresh chat and turn the step 02 connector off first.

**A bug the client test found.** The first time, Claude said "Stockroom Notes doesn't show any tags" and matched the note by its title. The tags were in `structuredContent`, but not in the text of `list_notes` or `get_note`, and neither description mentioned tags, so the model never saw them. I added the tags to both texts and descriptions, added a test that the text shows them, and redeployed. In a new try Claude said "Tags are showing now" and found the note by its tag. The lesson is step 02's again: what the model reads is the text and the description, and data it isn't told about doesn't exist for it. The unit tests didn't catch this; only a test in a real client did.

## Tool, resource or prompt?

The question I asked for each feature: **who should decide when it is used, and does it change anything?** The model decides tools, the app or user decides resources, and the user decides prompts. Anything that changes data must be a tool.

| Feature | Is | Why |
| --- | --- | --- |
| Save a note (`create_note`) | Tool | It changes data, and the model should do it when the user says "note this" in any words. A resource is read-only, so it could never save |
| Delete a note (`delete_note`) | Tool | It changes data for good. Its `destructiveHint` makes clients ask before running it, which a resource or prompt can't do |
| See which notes exist (`list_notes`) | Tool, **and** `resources/list` | The tool lets the model look up notes itself in the middle of a task (for example, to find an ID before deleting). The resource list lets the user browse and pick notes to attach. Same data, two different people deciding |
| Read one note (`get_note`) | Tool, **and** the `note://{id}` resource | The resource is for a rep who wants a customer's note in the chat on purpose ("attach the Karachi Foods note"). The tool is for when the model decides it needs the note. I keep both because not every client shows resources yet: a client with no resource picker still reaches the note through the tool |
| Summarize the week's notes (`summarize_notes`) | Prompt | It is a fixed request a manager repeats, started by a person, and it changes nothing. It does no work itself: it tells the model which tools to use |

### What I would move

- **`summarize_notes` should become a skill in step 10.** A manager has to know the prompt is in a menu; a skill would be picked by the model whenever someone asks for a summary in any words, and it could carry the summary's format as a file. I keep the prompt here only to learn the primitive.
- **Nothing should move from tool to resource.** Every tool either changes data or is a lookup the model needs mid-task. Removing `get_note` because the resource exists would break clients that don't show resources.
- **Later, `list_notes` could take a `tag` filter.** Today the prompt asks the model to read every page and keep the notes with that tag, which is fine for a few notes but slow for hundreds. Filtering in the server would need a tag index in KV, which isn't worth it at this size.
- **A per-customer resource could come later** (for example `customer://karachi-foods/notes`, all of one customer's notes in one attachment), once notes belong to real customer records in step 5.

## Notes for the grader

- Neither claude.ai nor ChatGPT shows MCP resources or prompts yet (28 December 2026), so the resource and the prompt are shown with the MCP Inspector against the live URL: `inspector-resource.png` and `inspector-prompt.png`. `claude.png` and `chatgpt.png` show the same notes reached through the tools.
- The work-checker's live call gets HTTP 403 (Cloudflare Error 1010), because Cloudflare blocks its Python client. The same URL answers HTTP 200 to curl, and the Inspector, Claude and ChatGPT all reach it.

## Practice

Practice: 1 A, 2 D, 3 A, 4 C, 5 C, 6 D, 7 C, 8 D, 9 C, 10 A, 11 C, 12 C, 13 B, 14 A, 15 B (first try: 6 of 15)

Retry of the nine I missed: 1 C, 2 C, 3 A, 4 A, 7 D, 8 B, 9 A, 12 D, 15 D (8 of 9 right; question 3 wrong again)

How I got here, honestly:

1. **First try, questions 1 to 4 (0 of 4).** All four were on Case 1, and each one turned on a fact in the case that I missed: tools turned off in the office's app (1, 3), old chats re-reading resources weeks later (2), and a public table that changes once a year (4).
2. **I stopped and studied before going on.** I asked for a study guide in Roman Urdu, [STUDY-GUIDE.md](STUDY-GUIDE.md), with the step's official topics from the README mapped to each section and the book and spec links, and no practice answers in it. I read it before questions 5 to 15.
3. **First try, questions 5 to 15 (6 of 11).** After the guide I got 5, 6, 10, 11, 13 and 14 right. My weakest part was choosing the mechanism (Domain 8.3): I confused a resource with a prompt in 7, chose a resource where a check and a record need a tool in 8, picked better descriptions where the model needed tools in 9, and chose a resource where reps who never open a menu need a skill in 15. In 12 I moved the emails to a tool, but the model still reads the same words; the safe fix is a person's yes where the data can leave.
4. **Retry of the nine I missed (8 of 9).** I went back to each one. Question 3 was wrong a second time: I still thought a prompt hands back a finished summary. The server calls no model, so the prompt only sends the messages; with tools turned off, the notes' text must go inside them, and the model in the app writes the summary. This is the point I will check again before step 10 (skills).

Score by exam domain on the first try: Domain 2 0 of 2, Domain 3 1 of 1, Domain 4 2 of 2, Domain 7 1 of 2, Domain 8 2 of 8. The rule I took from it: first ask who starts it (the model, the app or a person) and whether it only reads or also checks or writes something; then look for the fact in the case that decides it.

## How I worked through this step

This step took a lot of effort. In order, from 28 to 29 December 2026:

1. **Built it.** Copied the step 02 server, gave it its own Worker name and KV namespace, and added the `note://{id}` resource template, the `summarize_notes` prompt, tags, cache hints and the list-changed notification. Typecheck and 21 tests pass.
2. **Tested it locally.** Watched the list-changed notification arrive with two curl commands, and replaced a test that the Vitest runner can't run with one that checks our own part (and failed when I removed the call, so it really checks it).
3. **Deployed it twice.** First deploy, then a second one after the client test found that tags were missing from the tool text.
4. **Tested it in three clients.** The MCP Inspector (resources and prompt work), claude.ai (no resources or prompts shown, notes reached through the tools) and ChatGPT (its Memory and the old chat mixed into the answer until I named the connector).
5. **Took and cropped the screenshots**: `claude.png`, `chatgpt.png`, `claude-no-prompt-menu.png` and the three Inspector ones.
6. **Checked it** with the bootcamp's work-checker before committing, then committed, pushed and tagged `step-03-done` myself in GitHub Desktop. (I also pushed a wrong tag, `step-03-notes-as-resource`, by mistake; it points to the same commit and changes nothing.)
7. **Admitted I didn't understand it yet.** After building it, I said honestly that I still didn't know what the step's task had been. I asked for it to be explained again, several times, with simple examples and then through the Inspector's clicks.
8. **Studied, then practised.** I asked for a study guide ([STUDY-GUIDE.md](STUDY-GUIDE.md)), read it, answered all 15 practice questions, and redid every one I missed (see Practice above).

## Reflection

- What I learned: how a real MCP server offers the same notes as tools, as resources and as a prompt, and who picks each one.
- What was hard and how I got past it: all of it was hard, tools, resources, prompts and the practice questions. It took a lot of effort to complete. I asked for it to be explained again with simple examples until the difference between the three made sense, then read a study guide before going on with the questions.
- What I will learn next on my own: I will practise, finishing the step 03 practice questions and redoing the ones I got wrong. (Done on 29 December 2026: 6 of 15 on the first try, 8 of 9 on the retry. Question 3, what a prompt sends back when tools are off, is the one I will check again.)
