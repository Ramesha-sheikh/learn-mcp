# Step 01 notes: Hello World MCP server on Cloudflare

Live server: https://learn-mcp-step-01.rameshajaved1.workers.dev/mcp
Route: FDE Hackathon
Hours: in class 0 · at home 4 · total 4

## What I built and how to run it

A remote MCP server on Cloudflare Workers, for Stockroom, with two read-only tools:

- `greet`: takes a `name` (required, 1 to 100 characters) and returns "Hello, <name>! Welcome to Stockroom."
- `get_time`: takes an optional IANA `timezone` (UTC when left out) and returns the current date and time. An unknown zone such as `Mars/City` returns a clear, recoverable tool error that names valid zones, instead of crashing.

Each tool returns a short text answer and `structuredContent` that matches its Zod output schema.

How the files fit together:

| File | What it does |
| --- | --- |
| `src/index.ts` | The Worker's entry point. Creates the MCP handler once (`createMcpHandler` from `agents/mcp/server`) and sends `/mcp` to it; every other path returns 404 |
| `src/server.ts` | The factory: builds a new `McpServer` with both tools for every request, so nothing is shared between requests |
| `src/tools/greet.ts` | The `greet` tool: input and output schemas, description, annotations and handler |
| `src/tools/get-time.ts` | The `get_time` tool, including the recoverable error for an unknown time zone |
| `test/index.test.ts` | Checks that paths other than `/mcp` return 404 |
| `test/stateless.test.ts` | Sends 20 concurrent `greet` calls (on protocol 2026-07-28 and on the older 2025-11-25) and checks each caller gets its own greeting; checks the `Mars/City` error |

Commands (run inside `step-01-hello-world`):

```text
npm install          install the pinned dependencies
npm run dev          run locally (cf dev) at http://localhost:5173/mcp
npm run typecheck    generate Worker types and type-check (cf workers types && tsc)
npm test -- --run    run the tests in the Workers runtime (Vitest + @cloudflare/vitest-plugin)
npm run deploy       deploy to Cloudflare as learn-mcp-step-01 (cf deploy)
```

Testing locally: with `npm run dev` running, open the MCP Inspector (`npx @modelcontextprotocol/inspector`), add a server with transport **Streamable HTTP** and URL `http://localhost:5173/mcp`, connect, then run both tools from the **Tools** tab. Opening `/mcp` in a browser shows "Method not allowed", because a browser sends GET and MCP requests are POST.

Tested in clients: the deployed server is connected as a custom connector in Claude (`claude.png`) and as a custom MCP plugin in ChatGPT (`chatgpt.png`). In both, the model called `greet` and `get_time` and returned "Hello, Ramesha! Welcome to Stockroom." with the times in Lahore (`Asia/Karachi`) and London.

## My decisions

- One new `McpServer` per request through the factory, never one shared at module level. To check that the test really catches this, the code was changed to share one server on purpose: the older-protocol concurrency test failed with HTTP 500, and the code was put back.
- Tool descriptions say when to use each tool and when not to ("It does not tell the time", "It does not greet anyone"), so the model picks the right one. Claude turned "Lahore" into `Asia/Karachi` on its own because the description gives that example.
- Annotations: both tools are `readOnlyHint: true`; `greet` is idempotent, `get_time` is not, because its answer changes every second. Claude listed both under "Read-only tools".
- Upgraded `vite-plus` to 1.11.0 because `npm audit` reported a critical issue in the scaffold's version; `npm audit` now reports 0 vulnerabilities. Allowed install scripts only for `workerd` and `esbuild`, and denied `core-js-pure`.
- At Cloudflare sign-in I left the two sensitive permissions (API token provisioning and API tokens write) switched off, because deploying does not need them. I refused the 60-minute temporary account, because the server must stay live for grading.
- No sign-in on this step: the connectors use "No sign-in" in Claude and "No authentication" in ChatGPT. Sign-in comes in step 4.
- Cropped both screenshots to the chat only, so no private tabs, chat titles or account details are in the public fork.

## Notes for the grader

- The work-checker's live call (Python `urllib`) gets HTTP 403 "Error 1010: Access denied" from Cloudflare, which blocks that client's default User-Agent. The same request from curl, a browser or Claude's connector reaches the server and gets the right answer, so the server itself is reachable.
- In ChatGPT the model also searched the web for the times, as well as calling `get_time`. The greeting can only come from this server.

## Practice

Practice: 1 A, 2 B, 3 A, 4 C, 5 A, 6 C, 7 B, 8 D, 9 B, 10 C, 11 D, 12 C, 13 A, 14 A, 15 D

## Reflection

- What I learned: I read the code line by line and understood how an MCP server is built and which file does what. The MCP Inspector was new for me, and I learned how to use it to test the tools.
- What was hard, and how I got past it: Claude did the work from the prompts, but at first I didn't know what had actually happened. I asked Claude to explain each file one by one, and I checked on Cloudflare myself that the server was really deployed.
- What I will learn next on my own: I will keep learning the next steps together with my friends, and teach them what I learn as I go.
