# Claude's review: leads to check yourself

Step 03, checked on 28 December 2026, beside the code's report in `step-check.md` (seal dea5e98c2233bf52). These are leads, not verdicts.

## The code's exceptions (5)

1. **Reflection, three lines missing.** `NOTES.md` still ends with "(added at the end, in my own words)". Only you can write these.
2. **No package-lock.json committed.** Likely cause: nothing in step 03 is committed yet, and `package-lock.json` is in the folder. It clears once you commit the folder.
3. **Live server, HTTP 403 Error 1010.** The same as step 02: Cloudflare blocks the checker's Python client. A curl call to `https://learn-mcp-step-03.rameshajaved1.workers.dev/mcp` answered HTTP 200, and the MCP Inspector, Claude and ChatGPT all reached it. Worth a line under "Notes for the grader".

The typecheck and tests were run by hand (the checker's `--run` can't start npm on Windows): typecheck exit 0, 21 of 21 tests pass.

## The submission checklist

- **Note attached as a resource and a prompt run, in Claude and ChatGPT (or the Inspector).** Neither client shows resources or prompts yet, and `NOTES.md` says so with dates. The resource and the prompt are shown in `inspector-resource.png` and `inspector-prompt.png`. `claude.png` and `chatgpt.png` show the notes reached through the tools. Your call: whether the grader needs the Inspector files named in "Notes for the grader".
- **`chatgpt.png`**: the first follow-up ("Friday — 1 January 2027: Send Ali the price list") is not in the step 03 note. `NOTES.md` says it came from an earlier chat. A fresh chat with only the step 03 connector on would give a cleaner screenshot; your decision.
- **Hours line**: "at home (added at the end)" is a placeholder, not hours.
- **Practice**: four of fifteen answered. Not graded, and `NOTES.md` says when the rest will be done.
