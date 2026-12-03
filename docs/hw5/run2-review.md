# Run 2 review: `/fix-issue` v1 on #15

Written 2026-12-02 by Claude Code (Opus 5.5) from the session export, after reading all 2191 lines. `Lnnn` means a line in [`sessions/2026-12-02-ziqi-run2-security-headers.md`](sessions/2026-12-02-ziqi-run2-security-headers.md). Where the export collapses tool calls, counts and timings come from the run's local transcript (`~/.claude/projects/…/8014a2ae-….jsonl`). That transcript isn't committed, because its tool output includes a Clerk session token and the account's email. Following the HW5 rule in CLAUDE.md, this file only lists problems with their evidence. SKILL.md is unchanged.

| Item         | Value                                                                                                                                                                                                                    |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Task         | #15 `fix(security): set CSP, frame-ancestors, and Referrer-Policy headers`                                                                                                                                               |
| Skill        | v1 (`skill-v1`, `ff7fb42`)                                                                                                                                                                                               |
| Result       | All three acceptance criteria pass on the dev server and on a production build; PR #21, merged with a merge commit (`1e3dfb3`), no reviews                                                                               |
| Commits      | 10: Explore `f5194af`, Plan `c7c5309`, three RED/GREEN pairs (`5acf852`/`3157da5`, `7b6dfa1`/`d51386d`, `eb70e60`/`820c077`), wiring `35f7c71`, screenshots `168a059`                                                    |
| Tests        | 32 new in `src/lib/security-headers.test.ts`, 123 in all                                                                                                                                                                 |
| Time         | 4:18 PM to 9:16 PM. Claude's own turns add up to about 70 minutes, 54 of them in Explore (L406; run 1's Explore took 1m 43s). The rest is waiting at STOPs and prompts; the longest waits are 76, 50, 34, and 29 minutes |
| Operator     | Codex, on the user's instruction (plan L481–482, PR #21's AI disclosure)                                                                                                                                                 |
| Human inputs | Two Clerk sign-ins in the Playwright window, dev (L1801) and production (L1950)                                                                                                                                          |

## Operator

The plan and PR #21 say that Codex answered every STOP and that those reviews were not human. The operator's messages at L6, L408, L735, L795, L802, and L808 are in Chinese, and the ones from L824 on are in English. The export doesn't show who typed each message. Confirm who did before the README or the retrospective describes the run, especially L735 and L802, which changed the language of the run (problem D).

## Run 1 problems: what run 2 showed

| #   | Run 1 problem                        | Run 2                                                                                                                                                                                                                                                                                                                                                                       | Evidence                                |
| --- | ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| 1   | C.L.E.A.R. undefined                 | Came back. Claude searched tracked files and PR #18, then the untracked `notes-ziqi.md` and `run1-review.md`, and left it undefined because the notes say that was intentional. PR #21 says no C.L.E.A.R. review was done                                                                                                                                                   | L2110–2131; PR #21                      |
| 2   | Screenshots                          | Came back in a new form; see A                                                                                                                                                                                                                                                                                                                                              | L1842–1866                              |
| 3   | Export hides Playwright calls        | Came back. 28 lines collapse 88 calls of 11 tools (`browser_evaluate` 14, `browser_click` 14, `browser_console_messages` 12, `browser_snapshot` 11, `browser_navigate` 10, `browser_wait_for`, `browser_take_screenshot` and `browser_network_request` 6 each, `browser_network_requests` 5, `browser_tabs` and `browser_fill_form` 2 each). The text reports name no tools | For example L1761, L1774, L1932         |
| 4   | Compound command stopped at a prompt | Not seen. 81 of the 84 Bash calls were compound (`cd … && …`), and none was interrupted. In run 1 the interruption came from the operator's review of a keystroke (`notes-ziqi.md`), so this isn't a skill problem                                                                                                                                                          | Whole export                            |
| 5   | No Co-Authored-By trailer            | Came back: none of the 10 commits has one. Still a team decision                                                                                                                                                                                                                                                                                                            | `git log main..fix/15-security-headers` |
| 6   | No production build                  | Not a gap here. AC3 asks for one, so the plan included `npm run build` and `npm start` (L656–673) and Step 6 ran both (L1876–1905). The skill's own checks still don't include a build                                                                                                                                                                                      | L656–673, L1876–1905                    |

## New skill problems (v2 candidates)

### A. Screenshots of things a page doesn't show

- **Evidence:**
  - AC1 and AC3 are about response headers, and AC2 is about console messages. Step 6 asks for a screenshot per criterion, so Claude drew the evidence into the page (L1842–1866).
    - `ac1` and `ac3` are white overlays listing the header values that a same-origin `fetch()` read.
    - `ac2` has a yellow banner that summarizes the console result.
  - The overlays include conclusions that an image can't prove, such as "equals dev policy minus 'unsafe-eval': true" and "Console: 0 errors". Claude labeled them as added by the test browser, in the images and in the PR's Verification section.
  - `ac2` shows the account's avatar, which run 1 hid.
  - AC2 on production has no screenshot of its own; its result is a line of text at the bottom of `ac3`.
  - The screenshot commit was improvised again. This time it went into the push question (L2081–2083) instead of its own STOP as in run 1.
- **Possible change:** together with problem 2, in Step 6:
  - Take screenshots only of what the page itself shows, and never add elements to the page.
  - For headers, console messages, or network results, put the tool's output in the report and the PR as text.
  - Say when screenshots are committed.

### B. The skill's commit rule conflicts with CLAUDE.md's TDD commits

- **Evidence:** Step 5 commits once per plan step, after the diff STOP. CLAUDE.md asks for separate `[RED]` and `[GREEN]` commits. Claude settled it in the plan (L545–551):
  - The OK at the RED STOP also approves a `[RED]` commit of the test plus a stub, following the repo's #5 history (L461–467).
  - GREEN commits after the diff STOP.
  - It did this for all three test-first steps and flagged it for this review (L2183–2185).
- **Possible change:** write that order into Step 5:
  1. After the RED STOP, commit the test, and any stub it needs to fail on an assertion, as `test(<scope>): [RED] … (#<issue>) [plan n/N]`.
  2. After the diff STOP, commit `[GREEN]`.

### C. The plan relied on a command the project denies

- **Evidence:**
  - Plan step 4 and the verification plan included `curl -sI` (L650, L665). `.claude/settings.json` denies `Bash(curl *)`, so the call was refused (L1649–1653).
  - Claude found the rule (L1655–1660), didn't work around it with another HTTP client, and offered two options (L1718–1728). The operator chose reading the headers in the browser (L1735).
- **Possible change:** in Step 4, check each command in the plan's checks against the allow, ask, and deny lists in `.claude/settings.json`. Say that response headers can be read with the Playwright network tools.

### D. The rule that runs are in English lives only in a memory note

- **Evidence:**
  - At L735 the operator asked for Chinese. Claude switched, rewrote its memory note (L747–759), and pointed out the conflict (L785–787), so L757–791 are in Chinese.
  - The operator approved the RED commit, then rejected it at the permission prompt (L795–800), and at L802 reversed the language request.
  - Claude rewrote the memory note again (L807–815). Both memory writes show in the export only as "Wrote 1 memory".
  - The rule exists only in a memory note, not in the skill or CLAUDE.md, so an explicit request overrode it.
- **Possible change:** add to the skill's rules: write every reply in English for the whole run, because the export is evidence in a public English repo.

## Process and repository problems (outside the skill)

| Problem                                                                                                                                                                                                                                                                        | Evidence                                                                                                                                                                                                                              | Status                                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PR #21 was merged at 9:18 PM, before the exports were committed, the same as PR #18. The plan to add them to run 2's branch no longer works                                                                                                                                    | PR #21 has no `docs/hw5/sessions/` file                                                                                                                                                                                               | Committed by #22 with both reviews                                                                                                                                           |
| The run read the experiment's notes. At Step 7, Claude searched the untracked `notes-ziqi.md` and `run1-review.md` for C.L.E.A.R. (L2122–2128) and kept it undefined because "your notes say that was intentional" (L2130). So the notes made that decision, not the skill     | L2122–2131. No other read of these files appears; L27–28 is `git status` output                                                                                                                                                       | Open. Defining C.L.E.A.R. in v2 removes the reason to search. Run 3 will be able to read both reviews, because they'll be on `main`. Mention it as a limit of the comparison |
| The Playwright profile is persistent. Run 2 started signed in (L1763), although run 1 had closed the browser in another Claude session. The browser registry in `~/Library/Caches/ms-playwright/b/` gives `userDataDir: ~/Library/Caches/ms-playwright-mcp/mcp-chrome-549359a` | L1763; 0.0.86 README, "Persistent profile" (the default; `--isolated` keeps it in memory)                                                                                                                                             | Open. Corrects the earlier "temp directory" note (`notes-ziqi.md`, the line before run 1) and settles the placeholder in `mcp-setup.md`                                      |
| Because the profile persists, any agent that uses this repo's Playwright server browses as the signed-in account. The production sign-in went through GitHub OAuth (L1968), so the profile may also hold a GitHub session                                                      | L1962–1974                                                                                                                                                                                                                            | Open, the user's call: sign out of GitHub and Clerk in that window, use a Clerk test user with a password, or add `--isolated` and sign in every run                         |
| Two test events are in the development database                                                                                                                                                                                                                                | L2190; PR #21 "Known gaps"                                                                                                                                                                                                            | Harmless in dev. Claude named them after the issue and listed them                                                                                                           |
| Is the export safe to publish? It has no session token, email, or OAuth parameters: those stayed in collapsed tool output, and `__clerk_db_jwt` appears only as `…` in Claude's warnings (L2072, L2173)                                                                        | It shows the Clerk dev instance host (L1797, L1892, L1982, and in `ac1` and `ac3`), which every browser receives in the publishable key, and a teammate's commit email from `git show` (L465), which is already public in git history | Fine to commit as is                                                                                                                                                         |
| No `/mcp` screenshot                                                                                                                                                                                                                                                           | Same as run 1                                                                                                                                                                                                                         | Open: the user takes `docs/hw5/screenshots/mcp-connected.png`                                                                                                                |

## What worked

- All eight steps ran and none were skipped silently. The summary explains the curl substitution inside Step 4 (L2151–2154).
- Every STOP held:
  - after Explore (L344–406);
  - at the plan (L474);
  - at each RED (L761, L1017, L1210);
  - at each diff (L918, L1115, L1430, L1698);
  - at both sign-ins (L1801, L1950);
  - before the push (L2081).
- TDD followed CLAUDE.md closely:
  - Each RED failed on assertions only (L752–761, L1024, L1217).
  - Every test that passed at RED was shown to fail under a temporary mutation, then reverted, as the 2026-11-20 lesson says (L887–899, L1103–1105, L1396–1484).
  - When three mutations didn't apply because of a quoting error, Claude said so and redid them (L1407–1410).
  - Each GREEN commit message records the mutation check.
- It kept to the deny rule instead of working around it (L1718–1720).
- It checked its own claims:
  - `next typegen` runs without the Clerk key (L1680–1716);
  - the production policy is fixed in `.next/routes-manifest.json` (L1883–1893).
- It labeled a check beyond the criteria as supplementary and said where it was inconclusive: the iframe test (L2005–2018).
- When the operator said the user had signed in but the tab was still on GitHub's OAuth page, it waited instead of going on (L1962–1974).
- Before the export, it listed what the tool output contained (L2071–2079, L2172–2180).
- It kept the attribution right: the plan and PR #21 say Codex's STOP reviews were not human.
- It stayed in scope. The nonce-based CSP, HSTS, `nosniff`, `Permissions-Policy`, and violation reporting are follow-ups (L677–684, PR #21).
- Explore checked the installed Clerk 7.10.4 source and the Next.js 16.4 docs instead of relying on memory (L58–145).

## v2 candidates after two runs

| Priority | Change                                                                                                                                                                                                                                  | From                    |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| 1        | Define C.L.E.A.R. in Step 7. The definition has to come from the user                                                                                                                                                                   | Runs 1 and 2, problem 1 |
| 2        | Step 6 evidence: one screenshot per visible state, never two of the same state, account details cropped out, never change the page. Results the page can't show go in the report as text. Screenshots get their own commit after a STOP | Runs 1 and 2, 2 and A   |
| 3        | After each browser check, write in text which Playwright tools ran and the key part of what they returned                                                                                                                               | Runs 1 and 2, 3         |
| 4        | Step 5: `[RED]` commit after the RED STOP, `[GREEN]` commit after the diff STOP                                                                                                                                                         | Run 2, B                |
| 5        | Step 4: check the plan's commands against `.claude/settings.json`                                                                                                                                                                       | Run 2, C                |
| 6        | Rules: reply in English for the whole run                                                                                                                                                                                               | Run 2, D                |

Not proposed: problem 4 (didn't come back) and problem 6 (v1 built when the criterion asked for it). Problem 5 is the team's decision.

## To watch in run 3 (#16, v2)

- #16 adds the `/events` page: signed in, signed out, empty, and links. That's four visible states, so it tests whether v2's screenshot rules give one screenshot per state without changing the page.
- Whether v2's text record of the Playwright calls makes the MCP use readable in the export.
- AC4 is about access, so CLAUDE.md requires `requireUser()` and a test that other users' events never appear. Watch whether the skill gets that test written first.
- How long Explore takes. Run 2's 54 minutes went into model responses (gaps of 15 and 13 minutes between API requests, with no tool waiting), while reading the full Next.js CSP guide, Clerk's built source, and Next's config loader (L58–209).
- Whether the run stays in English, and whether it reads `docs/hw5/` notes or reviews.
