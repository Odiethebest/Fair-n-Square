# /fix-issue changelog

One entry per change: Problem → Evidence (session file and what happened) → Change. Git tags `skill-v1` and `skill-v2` mark each version; v1 is archived in [`history/SKILL.v1.md`](history/SKILL.v1.md) when v2 replaces it.

## v2 (2026-12-02)

From the reviews of the two v1 runs: [`run1-review.md`](../../../docs/hw5/run1-review.md) (#14) and [`run2-review.md`](../../../docs/hw5/run2-review.md) (#15). Line numbers point into the session exports in [`docs/hw5/sessions/`](../../../docs/hw5/sessions/): "run1" is `2026-12-02-ziqi-run1-home-page.md`, and "run2" is `2026-12-02-ziqi-run2-security-headers.md`. Codex operated both runs and answered every STOP. Run 3 (#16) is the first run on v2.

### 1. C.L.E.A.R. review: say it isn't defined, and stop searching

- **Problem:** Step 7 asks for a C.L.E.A.R. review, but nothing in the repo defines C.L.E.A.R. Neither PR has one, and in run 2 Claude looked for a definition in the experiment's own notes.
- **Evidence:**
  - Run 1 searched CLAUDE.md, SKILL.md, earlier PRs, and the plans, found nothing, and left a placeholder (run1 L782, L819–824, L904). The operator then had it state that no review was done (run1 L912–917).
  - Run 2 searched the tracked files and PR #18, then the untracked `docs/hw5/notes-ziqi.md` and `docs/hw5/run1-review.md`. It kept C.L.E.A.R. undefined because "your notes say that was intentional" (run2 L2110–2131).
- **Change:** Step 7 uses CLAUDE.md's definition if it has one. If it doesn't, the PR says "Not done: this repo doesn't define C.L.E.A.R. yet." Claude doesn't look in other files or make up a definition. The definition itself is still open.

### 2. Browser evidence: screenshots of real states only

- **Problem:** "Save a screenshot for each checked criterion" led to duplicate screenshots, altered pages, and screenshots of things a page can't show. It also didn't say when screenshots are committed.
- **Evidence:**
  - Run 1:
    - `ac1` and `ac3` are byte-identical (run1 L721).
    - The avatar was hidden with a CSS filter before `ac4` was taken (run1 L650, L664, L714).
    - Claude added its own screenshot STOP and commit to the plan (run1 L251).
  - Run 2:
    - AC1 and AC3 are about response headers and AC2 about console messages, so Claude drew overlays and a banner into the page, with its own conclusions in them (run2 L1842–1866).
    - `ac2` shows the avatar.
    - The screenshot commit went into the push question (run2 L2081–2083).
- **Change:** Step 6 now:
  - takes one screenshot per state that proves a criterion, named after every criterion it proves;
  - never changes the page;
  - keeps names, emails, and avatars out with element screenshots;
  - uses text, not screenshots, as the evidence for results the page doesn't display, such as headers and console messages;
  - ends with a STOP, then commits the screenshots by themselves;
  - also runs when only what the browser receives changed.

### 3. Write down what Playwright did

- **Problem:** The export collapses MCP calls, so it doesn't show which Playwright tools ran or what they returned.
- **Evidence:**
  - Run 1: 12 lines like "Called playwright 3 times (ctrl+o to expand)", for example run1 L529.
  - Run 2: 28 such lines hide 88 calls of 11 tools (for example run2 L1761, L1774, L1932). The reports never name a tool.
- **Change:** Step 6 item 3: after each check, write which tools were called and the part of their output that decided the result. Leave out tokens, cookies, and account details.

### 4. Separate `[RED]` and `[GREEN]` commits

- **Problem:** v1 commits once per plan step, after the diff STOP. CLAUDE.md asks for `[RED]` and `[GREEN]` commits.
- **Evidence:** Run 2 settled it in its plan. The OK at the RED STOP also approved a `[RED]` commit of the test and a stub (run2 L545–551), following the history of #5 (run2 L461–467). Claude flagged the conflict for review (run2 L2183–2185).
- **Change:** Step 5:
  - After the RED STOP, it commits the test and any stub as `test(<scope>): [RED] …`.
  - After the diff STOP, it commits the implementation as `[GREEN]`.
  - The stub, which makes RED fail on an assertion instead of an import, is now written into the step.

### 5. Check planned commands against the permissions

- **Problem:** A plan can rely on a command the project denies.
- **Evidence:** Run 2's plan used `curl -sI` (run2 L650, L665). `.claude/settings.json` denies `Bash(curl *)`, so the call was refused (run2 L1649–1653). Claude didn't work around the rule and asked what to do (run2 L1718–1728). The headers were read in the browser instead.
- **Change:** Step 4 checks each planned command against `permissions` in `.claude/settings.json`, and points to the Playwright network tools for response headers.

### 6. Replies stay in English

- **Problem:** The rule that runs are in English lived only in a memory note, and a request in a run can override a memory note.
- **Evidence:**
  - Run 1 has two Chinese passages (run1 L55–129, L459–495), because the memory then said to reply in Chinese everywhere.
  - In run 2, Codex asked for Chinese (run2 L735). Claude switched and rewrote its memory (run2 L747–791).
  - Codex then reversed the request (run2 L802), and Claude rewrote the memory again (run2 L807–815).
- **Change:** a new rule for the whole run: every reply is in English, even if someone asks to switch, because the export is evidence in a public English repo.

### Not changed

- **Compound commands stopping at a permission prompt** (run 1 review, problem 4): this didn't happen in run 2, where 81 of the 84 Bash calls were compound. Run 1's stop came from the operator's own review of a keystroke.
- **A production build** (problem 6): v1 ran one when the acceptance criterion asked for it (run2 L656–673, L1876–1905).
- **The Co-Authored-By trailer** (problem 5): a team decision, not a skill change.

## v1 (2026-12-02)

First version, written before any run. It encodes the team workflow from CLAUDE.md: read the issue's acceptance criteria, branch, Explore, Plan, implement one plan step at a time with tests, check the result in a browser with the Playwright MCP, open a PR, and end with a summary block.
