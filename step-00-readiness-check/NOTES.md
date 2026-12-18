# Step 00 notes: Are You Ready? Readiness Check

Route: FDE Hackathon
Hours: in class 0 · at home 4 · total 4 (about 3 hours over two days, then 1 hour to finish)

## Tool versions

Checked on 2026-12-17 on Windows 11, in my local clone `C:\Users\Lenovo\Documents\GitHub\learn-mcp`.

| Tool | Version | OK? |
| --- | --- | --- |
| Node.js | v26.13.1 | Yes (24.22.1 or later) |
| npm | 11.20.0 | Yes |
| Git | 2.56.1.windows.1 | Yes |
| Cloudflare CLI (`npx cf`) | 1.1.0 | Yes |

## Setup

- Fork `Ramesha-sheikh/learn-mcp` cloned with GitHub Desktop, and synced with `upstream` (panaversity/learn-mcp): already up to date.
- Claude project `Learn-mcp` created with my GitHub fork and project instructions that say never to commit or push.
- The Claude GitHub App was connected to the wrong GitHub account at first; I reconnected it to `Ramesha-sheikh`.
- Capabilities: "Create and edit files" and internet access on, with `agentfactory.panaversity.org` allowed. "Keep computer awake" set to "While working".
- Anthropic's `mcp-server-dev` plugin is added. A project thread confirmed all five skills (build-mcp-server, build-mcp-app, build-mcpb, work-checker, practice-questions) are available.
- `work-checker-skill.zip` and `practice-questions-skill.zip` uploaded under Customize → Skills on my Claude account and turned on.

### Skill self-tests

On my Claude account (Chat tab), on 2026-12-18: work-checker 38 of 38 passed, practice-questions 29 of 29 passed.

Run locally on Windows (the repo's copies, in the Code tab):

- work-checker: 37 of 38 passed. The failing test is "--run reports a passing typecheck": the script starts `npm` without a shell, which fails on Windows (`npm` is `npm.cmd`).
- practice-questions: crashed partway; 27 of 29 passed on a scratch copy. The script looks for `/work/` with a forward slash, so on Windows a generated mock's answers go to `work\work\mock-c\`.
- Both are Windows path or launch bugs in the bootcamp's scripts, not in my setup, so on Windows I use the skills from my Claude account. To report as an issue at https://github.com/panaversity/learn-mcp/issues. (Another Claude session once committed a fix to the bootcamp's skill files; I undid that commit before pushing, because those files belong to the bootcamp.)

## The seven checks

| Check | Passed? | What I read |
| --- | --- | --- |
| 1. Git and GitHub | Forked, cloned and synced with GitHub Desktop; I commit, tag `step-00-done` and push this file myself in GitHub Desktop | |
| 2. The terminal | Yes | |
| 3. Reading TypeScript | Yes, with help on question 3 (a 404 makes `res.ok` false, so the function returns `{ ok: false, message: "Stock service answered 404" }`) | |
| 4. HTTP, JSON and APIs | Yes (`200 OK`, `application/json; charset=utf-8`, `default_branch` is `main`, a missing repo gives 404) | |
| 5. SQL basics | Yes, with help matching `customer_id` to the customer in the `JOIN` (result: one row, Karachi Foods, 500) | |
| 6. Keeping secrets safe | Yes, on the second try. First try: I thought deleting `.dev.vars` came first and didn't know the deploy command. Second try: a leaked key is revoked (rotated) first, and a deployed secret is set with `npx cf workers secrets update NEON_URL`. I still mixed up the local file's name (`.env.vars`): it is `.dev.vars`, which `.gitignore` keeps out of git | Explained in my Claude session; still to read Field guide F0 (Keys on your computer) and 17.8 "Where do the secrets live?" |
| 7. Working with Claude in a Claude project | Yes: project with my GitHub fork and "never commit or push" instructions; I approved each command; build-mcp-server answered "remote server over HTTP" without editing files; permissions checked (see below); GitHub Desktop shows only commits I made. Not yet confirmed: that my local folder is added to the project as well as the fork | |

### Check 7: what Claude can reach

Asked in the Code tab of Claude Desktop (the README's fallback), on 2026-12-18:

- Folder: only my local clone, `C:\Users\Lenovo\Documents\GitHub\learn-mcp`, read and write.
- Commands: it can run PowerShell and Git Bash commands in that folder, and I approve them.
- GitHub: it can read my fork through git (`origin` is `https://github.com/Ramesha-sheikh/learn-mcp.git`, `upstream` is `panaversity/learn-mcp`). The Claude GitHub App is installed on `Ramesha-sheikh` for `learn-mcp` only.
- Commit and push: technically possible, but my project instructions forbid them. An instruction is not a permission, so I check every commit in GitHub Desktop myself.

## Reflection

- What I learned: I verified my tools and packages, understood what a 404 status code means, worked out the SQL query's answer myself, and explained what the `checkStock` function does.
- What was hard, and how I got past it: At first it was hard to understand the hackathon and the setup. I tried Step 00 over two days (about 3 hours) and couldn't finish it. On the last day I did one small task at a time, with each step explained, and finished in about an hour.
- What I will learn next on my own: More advanced topics, because the FDE path is the best way for me to learn and to get ready for the real-world market.
