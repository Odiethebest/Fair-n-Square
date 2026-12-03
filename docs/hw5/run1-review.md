# Run 1 review: `/fix-issue` v1 on #14

Written 2026-12-02 by Claude Code (Opus 5.5) from the session export, after reading all 983 lines. `Lnnn` means a line in [`sessions/2026-12-02-ziqi-run1-home-page.md`](sessions/2026-12-02-ziqi-run1-home-page.md). Following the HW5 rule in CLAUDE.md, this file only lists problems with their evidence. SKILL.md is unchanged; v2 is decided after run 2.

| Item         | Value                                                                                      |
| ------------ | ------------------------------------------------------------------------------------------ |
| Task         | #14 `fix(home): replace the create-next-app starter page`                                  |
| Skill        | v1 (`skill-v1`, `ff7fb42`)                                                                 |
| Result       | All four acceptance criteria pass in the browser; PR #18, merged with a merge commit       |
| Commits      | 4: Explore `55c64c8`, Plan `2b50778`, Implement `45415a8`, screenshots `1c3208d`           |
| Time         | About 20 minutes (first STOP at 3:40 PM, summary at 3:56 PM)                               |
| Operator     | Codex, on the user's instruction (see below)                                               |
| Human inputs | The Clerk sign-in in the Playwright window, and the decision to have Codex operate the run |

## Operator

Codex operated the run. It answered every STOP and permission prompt: the Explore questions (L133), the plan, the diff (L499), the screenshots (L744), and the push and PR (L912). Claude recorded this in the plan (L161) and in the PR's AI disclosure (L898–902). PR #18 was merged with no reviews. When the README, the PRs, or the retrospective describe these runs, the STOP reviews are an agent's, not a human's. The user chose the same setup for runs 2 and 3.

## Skill problems (v2 candidates)

### 1. "C.L.E.A.R. review" is undefined, so PR #18 has none

- **Evidence:** Claude looked for a definition in CLAUDE.md, SKILL.md, earlier PRs, and the plans (L782, L819–824), didn't invent one, and left a placeholder (L904). The operator then had it state that no C.L.E.A.R. review was done (L912–917, L954–956). The Definition of Done in CLAUDE.md requires one.
- **Possible change:** define C.L.E.A.R. in step 7. The definition has to come from the user.

### 2. Step 6 says too little about screenshots

- **Evidence:**
  - ac1 and ac3 are byte-identical (L721; `cmp` confirms). AC3's actual behavior, the Sign in and Sign up buttons opening Clerk, is in the text report only.
  - The skill says nothing about account details. The operator had to add that (L633). Claude then hid the avatar with a CSS filter before capturing ac4 (L650, L663–664, L714), so the evidence screenshot shows an altered page.
  - The skill doesn't say when screenshots are committed. Claude added its own STOP and commit for them to the plan (L251).
- **Possible change:** take one screenshot per state that proves a criterion, never two of the same state; keep account details out by cropping to an element, never by changing the page; commit screenshots as their own commit after a STOP.

### 3. The export doesn't show what Playwright did

- **Evidence:** 12 lines collapse the MCP calls to "Called playwright N times (ctrl+o to expand)" (for example L529, L534, L540, L551, L556, L573, L636, L657). The export proves the server was used, but not which tools ran or what they returned. The text reports give results (for example "scrollWidth 375 = clientWidth 375") without naming the tools. HW5 Part 2 needs this as MCP evidence.
- **Possible change:** after each browser check, write in text the Playwright tools used and what each returned.

### 4. A compound command stopped at a permission prompt

- **Evidence:** `cat .prettierignore; echo ---; npx prettier --check …; echo exit=$?` was interrupted at the prompt (L269–270), and the operator asked for plain separate commands (L272–274). The summary records it (L977–978). Claude ran single commands from then on.
- **Possible change:** run each check as its own command, matching the allow list in `.claude/settings.json`.

### 5. Commits have no Co-Authored-By trailer

- **Evidence:** Claude noted that none of the 4 commits has one (L829, L902). The repo is inconsistent here. Yunhong's commits (#5, #8, #10) and the HW5 setup commits (#13) carry `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Ziqi's HW4 commits (#3), which were also mostly AI-generated, don't. CLAUDE.md has no rule about it.
- **Possible change:** low priority. Decide whether the team wants the trailer. If it does, add it to the skill's commit format, or as a convention in CLAUDE.md (a team file, so ask first).

### 6. No production build

- **Evidence:** "`npm run build` was not run" (L853). The skill's checks are typecheck, lint, test, and format:check only.
- **Possible change:** none yet. #15 AC3 explicitly needs a production build, so run 2 will show whether v1 misses it. Don't warn the run about it in advance.

## Repository problems (outside the skill)

| Problem                                                                                                                                                                             | Evidence                                     | Status                                                                   |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------ |
| `.playwright-mcp/` wasn't gitignored. A signed-in page snapshot includes the user menu, and Prettier failed on its 5 `page-*.yml` files, so `npm run format:check` failed on `main` | L567–571, L731; `format:check` after the run | Fixed by #19 / PR #20 (`/.playwright-mcp/` in `.gitignore`)              |
| `next dev` wrote an untracked `AGENTS.md` on every start                                                                                                                            | L521–526, L624–625, L889                     | Fixed by #19 / PR #20 (`agentRules: false`)                              |
| No `/mcp` screenshot: the operator couldn't capture a terminal window (`notes-ziqi.md`, 15:37)                                                                                      | L6–7: "MCP dialog dismissed"                 | Open: the user takes `docs/hw5/screenshots/mcp-connected.png`            |
| Two passages are in Chinese (L55–129, L459–495), because a saved memory told Claude to reply in Chinese everywhere                                                                  | Those lines                                  | Memory changed: English inside `/fix-issue` runs. The export stays as is |
| The export wasn't committed before PR #18 was merged                                                                                                                                | PR #18 has no `docs/hw5/sessions/` file      | Committed by #22, after PR #21 was also merged first                     |

## What worked

- All eight steps ran and none were skipped silently. Claude explained why step 5 wasn't test-first (L966–968) and filled in the summary block (L961–979), then reminded the user to `/export` (L981).
- Every STOP held: after Explore (L78–131), at the diff (L459–497), at the screenshots (L674–742), and before the push (L802–910).
- It didn't invent what C.L.E.A.R. means (L819–824).
- It stayed in scope. It found the Arial font in `globals.css`, the boilerplate README, the missing home link, the starter SVGs, and the `/events` list, and listed them as follow-ups instead of fixing them (L125–127, L878–892).
- Explore checked the installed Clerk 7.10 types instead of relying on memory (L37–51).
- Screenshots saved with an explicit path landed in `docs/hw5/screenshots/`, which settles the earlier risk about the MCP output folder.
- The sign-in persisted within one browser context (`notes-ziqi.md`). It hasn't been tested across a new session.

## To watch in run 2 (#15)

- Whether v1 verifies a production build when an acceptance criterion needs one (problem 6).
- Whether problems 2–5 come back on a task that has no visible page change of its own.
- Whether the Clerk sign-in survives a new Claude session (the Playwright profile is a temp directory by default).
- Step 6 runs after the implementation commit. In run 1 everything passed, so this caused nothing. If a browser check fails in run 2, the fix becomes an extra commit.
