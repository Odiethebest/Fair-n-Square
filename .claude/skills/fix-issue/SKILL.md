---
name: fix-issue
description: Work one GitHub issue in this repo from its acceptance criteria to an open pull request. Reads the issue, explores, plans, implements one step at a time with tests, checks the result in a browser, and opens the PR. Use when the user runs /fix-issue with an issue number.
argument-hint: <issue-number>
disable-model-invocation: true
---

# /fix-issue

Take GitHub issue #$ARGUMENTS from its acceptance criteria to an open pull request, following the team workflow in CLAUDE.md (Explore → Plan → Implement → Commit).

## Rules for the whole run

- Follow the steps in order. If a step can't be done, say which step and why, then continue or stop as that step says. Never skip a step silently.
- **STOP** means: end your turn and wait for the user. Don't continue on your own after a STOP.
- The scope is the issue's acceptance criteria. If you find other problems, list them as follow-ups in the PR instead of fixing them.
- CLAUDE.md still applies in full, including TDD for `src/domain` and authorization rules, and never editing a test to make it pass.
- Stage files by path; never `git add -A` or `git add .`. Never push, open the PR, or merge without asking. Never force-push.
- Write every reply in English, even if someone asks you to switch: the session is exported as evidence to a public English repo. If asked, say why and go on in English.

## Steps

### 1. Read the issue

1. If `$ARGUMENTS` is empty or not a number, ask for the issue number and STOP.
2. Run `gh issue view $ARGUMENTS`. If the issue is closed or doesn't exist, say so and STOP.
3. Restate each acceptance criterion as Given/When/Then, numbered AC1, AC2, and so on. If the issue has none, or one is ambiguous, write your questions and STOP.

### 2. Branch

1. Run `git fetch` and `git status -sb`. If there are uncommitted changes to tracked files, or local `main` is behind `origin/main`, report it and STOP.
2. From an up-to-date `main`, create `<type>/<issue>-<slug>`: `feat` for a user story, `fix` for a bug, `chore` for setup or docs.

### 3. Explore (read only)

1. Read the code the issue touches. Check library behavior against the installed packages and `node_modules/next/dist/docs/`, not memory.
2. Write `docs/explore/<issue>-<slug>.md` with: Summary, What exists (with file paths), What the acceptance criteria need, Open questions.
3. Show the open questions and STOP. After the user answers, commit the note by itself: `docs(explore): explore <summary> (#<issue>)`.

### 4. Plan

1. Enter plan mode and write a plan of numbered steps. Start it with the answers to the open questions. Each step lists its files, its tests, and how it will be checked, and says whether it is test-first.
2. Check every command the plan runs against `permissions` in `.claude/settings.json`, and don't plan one that `deny` blocks. To read response headers, plan the Playwright network tools (Step 6), not `curl`.
3. STOP for approval. After approval, commit only the plan file: `docs(plans): plan <summary> (#<issue>)`.

### 5. Implement, one plan step at a time

For each plan step:

1. If the step is test-first:
   1. Write only the test. If the code under test doesn't exist yet, also write a stub with the planned signatures, so the test fails on an assertion and not on an import. Format both with `npx prettier --write <file>`, run the test, and show it failing on an assertion. STOP (RED).
   2. After the user's OK, commit the test and any stub: `test(<scope>): [RED] <summary> (#<issue>) [plan n/N]`.
   3. Write the minimum code that passes, without editing the test (GREEN).
2. Run `npm run typecheck`, `npm run lint`, `npm test`, and `npm run format:check`.
3. Show the diff, including new untracked files, and STOP before committing.
4. After approval, commit with `<type>(<scope>): [GREEN] <summary> (#<issue>) [plan n/N]` for a test-first step, or `<type>(<scope>): <summary> (#<issue>) [plan n/N]` otherwise.

### 6. Check it in the browser

If any step changed a page or what the browser receives, such as response headers:

1. Start the dev server with `npm run dev` in the background.
2. With the Playwright MCP tools, open each affected page and check every acceptance criterion the browser can show: what the page displays, and what the browser receives or logs (response headers, console messages). Use a 375 px wide viewport for judge pages. If a page needs sign-in, ask the user to sign in in the Playwright browser window. Never ask for a password in chat.
3. After each check, write in text which Playwright tools you called and the part of their output that decided the result, such as a header value from `browser_network_request` or the messages from `browser_console_messages`. The session export collapses MCP calls, so this text is the only record of what the browser did. Leave out tokens, cookies, and account details.
4. Screenshots show only what the page itself displays:
   - Take one per state that proves a criterion. If one state proves several criteria, take it once and name it after all of them: `docs/hw5/screenshots/<issue>-<slug>-ac<n>.png`, or `…-ac1-ac3.png`.
   - Never change the page for a screenshot: no injected elements, overlays, or styles.
   - Keep names, emails, and avatars out of the frame with an element screenshot (`target` from `browser_snapshot`) of the part that proves the criterion.
   - A result the page doesn't display, such as a header or a console message, gets no screenshot. The text from item 3 is its evidence.
5. Stop the dev server. Report each criterion as pass or fail, with the URL, what you saw, and its evidence (screenshot path or text). STOP.
6. After the OK, commit the screenshots by path: `docs(hw5): add browser screenshots for <summary> (#<issue>)`.

If nothing the browser shows or receives changed, say so and skip this step.

### 7. Open the pull request

1. Ask before pushing. After the OK, push the branch and open the PR with `gh pr create`. The body has:
   - `Closes #<issue>.` and a table of the commits by phase (Explore, Plan, Implement, screenshots).
   - Verification: the checks that ran and their results, and how each acceptance criterion was checked.
   - Known gaps and follow-ups.
   - AI disclosure: approximate % AI-generated, the tools used, and what the user reviewed.
   - A C.L.E.A.R. review, if CLAUDE.md defines C.L.E.A.R. If it doesn't, write "Not done: this repo doesn't define C.L.E.A.R. yet." Don't look for a definition in other files, and don't make one up.
2. Never merge the PR.

### 8. Summary

End the run with this block, filled in, and remind the user to `/export` the session before `/clear` or `/compact`:

```text
## /fix-issue summary
Task: #<issue> <title>
Steps completed:
Steps skipped, and why:
Files changed:
Checks: typecheck <ok|fail> · lint <ok|fail> · tests <n passed> · format:check <ok|fail> · browser <pass|fail|not run>
Needed the user for:
PR: <url>
```
