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
2. STOP for approval. After approval, commit only the plan file: `docs(plans): plan <summary> (#<issue>)`.

### 5. Implement, one plan step at a time

For each plan step:

1. If the step is test-first, write only the test, format it with `npx prettier --write <file>`, run it, and show it failing on an assertion. STOP (RED). After the user's OK, write the minimum code that passes without editing the test (GREEN).
2. Run `npm run typecheck`, `npm run lint`, `npm test`, and `npm run format:check`.
3. Show the diff, including new untracked files, and STOP before committing.
4. After approval, commit with `<type>(<scope>): <summary> (#<issue>) [plan n/N]`.

### 6. Check it in the browser

If any step changed a page or what the browser receives:

1. Start the dev server with `npm run dev` in the background.
2. With the Playwright MCP tools, open each affected page and check every acceptance criterion a user can see. Use a 375 px wide viewport for judge pages.
3. Save a screenshot for each checked criterion as `docs/hw5/screenshots/<issue>-<slug>-ac<n>.png`.
4. Report each criterion as pass or fail, with the URL and what you saw. If a page needs sign-in, ask the user to sign in in the Playwright browser window. Never ask for a password in chat.
5. Stop the dev server.

If nothing visible changed, say so and skip this step.

### 7. Open the pull request

1. Ask before pushing. After the OK, push the branch and open the PR with `gh pr create`. The body has:
   - `Closes #<issue>.` and a table of the commits by phase (Explore, Plan, Implement).
   - Verification: the checks that ran and their results, and how each acceptance criterion was checked.
   - Known gaps and follow-ups.
   - AI disclosure: approximate % AI-generated, the tools used, and what the user reviewed.
   - A C.L.E.A.R. review.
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
