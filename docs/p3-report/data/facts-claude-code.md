# Facts for "Claude Code Mastery" (Fair-n-Square)

Collected 2026-12-09 (PST), read-only, from the local checkout on `main` at `507bcad` (`git status -sb` → `## main...origin/main`, so it matches origin/main) and from GitHub (`gh`, `gh api` GETs). Repo: https://github.com/Odiethebest/Fair-n-Square

- People: git author `odieyang` / GitHub `Odiethebest` = Ziqi; git author `Yunhong Huang` / GitHub `santiaojun` = Yunhong.
- All times are Pacific (PST, UTC−8). GitHub stores UTC; I converted each one.
- Open and not merged: #146 (blog, `docs/blog/post.md`), #147 (`docs/reflections/ziqi.md`), and #148 (5 Ziqi session exports in `docs/sessions/`). None of them touches `CLAUDE.md`, `docs/claude/`, `.claude/`, or `.mcp.json` (`gh pr list --state open --json files`). Each item below says which facts change if they merge.
- Rubric text: `p3-spec.txt:32-67` (requirements) and `:136-138` (the 55-point "Excellent" row).

---

## 1. CLAUDE.md, imports, evolution, conventions

**Size:** `CLAUDE.md` has 195 lines (`wc -l CLAUDE.md`). Its imports add 151 more: `docs/prd.md` 34, `clear-review.md` 28, `security.md` 25, `coding-conventions.md` 18, `domain-rules.md` 17, `do-dont.md` 17, `testing-strategy.md` 12. That makes 346 lines loaded in total.

**`@` imports (7)** (`grep -n "@docs" CLAUDE.md`):

| Line | Import                                  |
| ---- | --------------------------------------- |
| 5    | `@docs/prd.md` (inline)                 |
| 6    | `@docs/claude/clear-review.md` (inline) |
| 129  | `@docs/claude/domain-rules.md`          |
| 131  | `@docs/claude/coding-conventions.md`    |
| 133  | `@docs/claude/testing-strategy.md`      |
| 135  | `@docs/claude/security.md`              |
| 146  | `@docs/claude/do-dont.md`               |

The README is not imported: `CLAUDE.md:7` says "(not auto-loaded)".

**The imports were verified to load:** PR #69 (https://github.com/Odiethebest/Fair-n-Square/pull/69), AC1 row. Codex ran `claude --init-only` with a temporary `InstructionsLoaded` hook, which recorded all six new module files with `load_reason=include` and `parent_file_path=CLAUDE.md`. A no-tools `claude -p` probe then quoted 11 lines from the modules, and all 11 matched. AC2: the split was byte-identical to the 215-line original (`identical: 20789 bytes`).

**Commit counts:**

| Scope                           | Commits                                                   | First                       | Latest                      |
| ------------------------------- | --------------------------------------------------------- | --------------------------- | --------------------------- |
| `git log --follow -- CLAUDE.md` | 31 (Ziqi 23, Yunhong 8)                                   | `fbdf592`, 2026-11-18 20:59 | `94ef2cb`, 2026-12-08 11:50 |
| `git log -- docs/claude/`       | 36 with merges, 30 without                                | `c4b21c4`, 2026-12-03 12:26 | `be72234`, 2026-12-08 16:20 |
| Both together                   | 70 unique with merges; 53 non-merge (Ziqi 40, Yunhong 13) |                             |                             |

**Size over time:**

| Commit                             | Lines |
| ---------------------------------- | ----- |
| `fbdf592` (raw `/init`)            | 49    |
| `e197876`                          | 181   |
| `c4b21c4^`                         | 215   |
| `c4b21c4` (after the module split) | 151   |
| `HEAD`                             | 195   |

(Each from `git show <sha>:CLAUDE.md | wc -l`.)

**Notable evolution commits** (`git log --follow`; PR from `gh api repos/.../commits/<sha>/pulls`):

| #   | SHA       | Date (PST)  | Author  | PR   | What changed                                                                                                      |
| --- | --------- | ----------- | ------- | ---- | ----------------------------------------------------------------------------------------------------------------- |
| 1   | `fbdf592` | 11/18 20:59 | Ziqi    | #1   | Raw `/init` output committed (49 lines)                                                                           |
| 2   | `e197876` | 11/18 21:06 | Ziqi    | #1   | `/init` output replaced with the team CLAUDE.md (+180 lines changed)                                              |
| 3   | `f55b0aa` | 11/18 21:08 | Ziqi    | #1   | Adds `docs/prd.md` and the first `@` import                                                                       |
| 4   | `315a138` | 11/20 22:43 | Yunhong | #9   | Second `/init` review; adds all 11 "Lessons learned" entries (#8)                                                 |
| 5   | `c4b21c4` | 12/3 12:26  | Ziqi    | #69  | Splits CLAUDE.md into 6 `docs/claude/*.md` modules with `@` imports and defines C.L.E.A.R. (215 → 151 lines, #50) |
| 6   | `bfb7d56` | 12/4 14:35  | Yunhong | #85  | Adds the Hooks section (#51)                                                                                      |
| 7   | `382e4e7` | 12/4 21:13  | Ziqi    | #92  | Hooks don't cover a worktree that a session moved into (#91)                                                      |
| 8   | `ca6eede` | 12/5 09:36  | Ziqi    | #95  | Adds "Writing shell commands that don't prompt" (#94)                                                             |
| 9   | `1444a5a` | 12/5 16:00  | Yunhong | #101 | Adds the Sub-agents section for `security-reviewer` (#54)                                                         |
| 10  | `94ef2cb` | 12/8 11:50  | Yunhong | #141 | Latest: lists the conflict routes (#65)                                                                           |

Also: `c49c90c` (12/5 15:41, Yunhong, PR #99) describes CI and edits a lesson to drop "and there is no CI".

**Lessons learned:** 11 entries (`CLAUDE.md:185-195`), all dated 2026-11-19 or 2026-11-20.

- All 11 were added in `315a138` (11/20), shown by `git show 315a138 -- CLAUDE.md | grep "^+- 2026"`.
- Two were edited later: lesson 1 by #51 and lesson 6 by #53 (`c49c90c`).
- **Gap:** no new lesson was added during Project 3 (12/2–12/9), although line 183 says to "Append a dated, one-line rule whenever Claude repeats a mistake or a retro produces a new rule."

**Where each topic lives:**

| Topic            | Where                                                                                                                            |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Conventions      | `docs/claude/coding-conventions.md` (18 lines; imported at `CLAUDE.md:131`)                                                      |
| Architecture     | `CLAUDE.md:76-115`: three layers, Routes, Database (`:95`), Deploys (`:103`), and 5 numbered Architecture decisions (`:109-115`) |
| Domain model     | `CLAUDE.md:117`; domain rules in `docs/claude/domain-rules.md` (`:129`)                                                          |
| Testing strategy | `docs/claude/testing-strategy.md` (`:133`): TDD, unit/integration/E2E, coverage, Stryker                                         |
| OWASP            | `docs/claude/security.md`, heading `## Security (OWASP Top 10)` (`:135`)                                                         |
| Other sections   | Definition of Done `CLAUDE.md:137`; Workflow `:148`; Hooks `:155`; Sub-agents `:165`; HW5 rules `:169`; Do/Don't `:146`          |

---

## 2. Auto-memory

Auto-memory lives in `~/.claude/projects/<project>/memory/`, outside the repo, so the files themselves are not committed. `docs/p3-evidence/README.md:41-48` (§3) says so: "This is the one section without a committed artifact."

**§3's example:**

- Yunhong's session `96cd3e84` wrote `pr101-third-auth-exception.md` (type `project`, with an index line in `MEMORY.md`) at 12/5 16:19.
- After compaction it was recalled, and the follow-up stayed deferred until #100 merged.
- It was retired at 12/5 17:03, once `security-reviewer.md` on `main` already had the third authorization exception (merge `802e0de`).
- The quoted memory text is in §3, but the transcript it comes from is not committed.

**Memory use visible in committed session exports:** 11 "Recalled/Wrote N memory" lines across 8 exports (`grep -c -E "(Recalled|Wrote) [0-9]+ memor"`):

| Export                                                               | Line(s)          | Shows                                                                                 |
| -------------------------------------------------------------------- | ---------------- | ------------------------------------------------------------------------------------- |
| `docs/sessions/2026-12-03-ziqi-issue-38.md`                          | :91              | Recalled 1                                                                            |
| `docs/sessions/2026-12-04-ziqi-issue-56.md`                          | :743             | Wrote 1                                                                               |
| `docs/sessions/2026-12-04-ziqi-issue-78.md`                          | :1375            | Wrote 1                                                                               |
| `docs/sessions/2026-12-04-ziqi-issue-41-continued.md`                | :2639            | Wrote 2                                                                               |
| `docs/sessions/2026-12-05-yunhong-p3-evidence-and-browser-checks.md` | :2069            | Wrote 1: the #101 follow-up memory from §3, written right after the #100 review draft |
| `docs/hw5/sessions/2026-12-02-ziqi-setup-and-run1-review.md`         | :140, :1204      | Wrote 1, then 2 (and a `MEMORY.md` rewrite at :1207)                                  |
| `docs/hw5/sessions/2026-12-02-ziqi-run2-security-headers.md`         | :747, :759, :807 | Recalled 1, then Wrote 1 twice                                                        |
| `docs/hw5/sessions/2026-12-02-ziqi-run3-events-list.md`              | :177             | Recalled 1                                                                            |

- `docs/sessions/2026-12-03-ziqi-issue-39.md:78-80`: a session `cat`s the memory folder, and the first `MEMORY.md` index line is visible: "[User language](user-language-chinese.md) — Chinese in chat; English inside /fix-issue runs and in all repo content".
- **Memory led to a skill change:** `.claude/skills/fix-issue/CHANGELOG.md:60-67` (v2 change 6). The "runs are in English" rule lived only in a memory note. In run 2, Claude rewrote the memory twice when the operator switched languages (run2 L747–791, L807–815), so v2 moved the rule into SKILL.md.
- **Weakness:** each export shows only the collapsed line ("Wrote 1 memory (ctrl+o to expand)"), not the memory's content. The only memory content in the repo is §3's quote and the one index line above.

---

## 3. Skills (`.claude/skills/`, 2)

### `/fix-issue` (Ziqi)

**Files:** `.claude/skills/fix-issue/SKILL.md` (98 lines, `disable-model-invocation: true`), `CHANGELOG.md`, and `history/SKILL.v1.md` (88 lines).

**Tags** (`git tag -l`, `git ls-remote --tags origin`; both on origin):

| Tag        | Kind                                                                  | Points to                                                                         |
| ---------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `skill-v1` | Annotated (tag object `8e8ee43`, 12/2 15:02, message "/fix-issue v1") | `ff7fb42` "chore(skill): add /fix-issue v1 (#13)", 12/2 15:02                     |
| `skill-v2` | Lightweight                                                           | `16f6187` "chore(skill): write /fix-issue v2 from runs 1 and 2 (#24)", 12/2 21:51 |

v1 was archived in `388910a` (12/2 21:49).

**CHANGELOG** (`.claude/skills/fix-issue/CHANGELOG.md`): v2 has **6 changes**, each written as Problem → Evidence → Change, plus 3 "Not changed" items and the v1 entry:

1. C.L.E.A.R. undefined: stop searching and say so (`:9-15`).
2. Screenshots only of real states, with no page changes (`:17-35`).
3. Record which Playwright tools ran and what they returned (`:37-43`).
4. Separate `[RED]` and `[GREEN]` commits (`:45-52`).
5. Check planned commands against the permissions; `curl` is denied (`:54-58`).
6. Replies stay in English (`:60-67`).

**HW5 runs** (`docs/hw5/README.md:73-79`):

| Run | Issue | Version | PR  | Review                                                    |
| --- | ----- | ------- | --- | --------------------------------------------------------- |
| 1   | #14   | v1      | #18 | `docs/hw5/run1-review.md`                                 |
| 2   | #15   | v1      | #21 | `docs/hw5/run2-review.md`                                 |
| 3   | #16   | v2      | #26 | `docs/hw5/run3-review.md`: "5 of the 6 v2 changes worked" |

- Exports: `docs/hw5/sessions/2026-12-02-ziqi-run{1,2,3}-*.md`.
- The invocations are visible at `run1-home-page.md:9` (`❯ /fix-issue 14`), `run2-security-headers.md:6`, and `run3-events-list.md:6`.
- **Caveat:** Codex operated all three runs and answered every STOP (`docs/hw5/README.md:24-27`). Only rows 1, 4, and 5 are clearly v2's own effect (`:95-98`).

**Project 3 use (after HW5), all operated by Codex on Ziqi's instruction:**

| Issue | Invocation                                                                                      | PR       | Note                                                                                                     |
| ----- | ----------------------------------------------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------- |
| #38   | `docs/sessions/2026-12-03-ziqi-issue-38.md:6` (`❯ /fix-issue 38`)                               | #68      | Body: "No human reviewed the code in this session. The checkpoint reviews were done by an agent (Codex)" |
| #50   | `docs/sessions/2026-12-03-ziqi-issue-50.md:6`                                                   | #69      | Codex answered every checkpoint                                                                          |
| #39   | `docs/sessions/2026-12-03-ziqi-issue-39.md:110-111` (`<command-name>/fix-issue</command-name>`) | #70, #71 | Body: "written by Claude Code (Opus 5.5) with the `/fix-issue` skill. Codex operated the run"            |

### `/clear-review` (Yunhong)

**Files:** `.claude/skills/clear-review/SKILL.md` (39 lines, v2, reads through the `github-yunhong` MCP server), `CHANGELOG.md`, and `history/SKILL.v1-read-only.md` (36 lines).

**Tags** (both on origin):

| Tag                | Kind                                                | Points to                                                                                    |
| ------------------ | --------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `yunhong-skill-v1` | Lightweight                                         | `4fadbdf` "feat(claude): add clear-review skill v1 (#52)", 12/3 16:49                        |
| `yunhong-skill-v2` | Annotated (tag object `445dd48`, tagged 12/5 18:31) | `c98298e` "feat(claude): refine clear-review and document HW5 experiments (#52)", 12/3 18:05 |

The v2 tag's message: "clear-review skill v2 (#52): validated on PR #69 (Run 3)".

**CHANGELOG:** v2 has **3 changes**:

1. Project template and branch policy: use Context/Logic/Evidence/Architecture/Risk instead of Concise/Logical/Explicit/Adaptive/Reflective.
2. Issue discovery and acceptance evidence.
3. Large responses and MCP provenance.

It also has a "v1 configuration adaptation" entry (a read-only PAT, so publication moves to `gh`) and the v1 entry.

**HW5 runs** (`docs/hw5/yunhong/README.md:17-23`). All three targets are Ziqi's PRs; drafts only, never posted (`docs/sprints/sprint-1/retro.md:68`):

| Run | Version | Target PR | Export                                                 | Review                            |
| --- | ------- | --------- | ------------------------------------------------------ | --------------------------------- |
| 1   | v1      | #68       | `docs/hw5/sessions/2026-12-03-yunhong-v1-run1-pr68.md` | `docs/hw5/yunhong/run1-review.md` |
| 2   | v1      | #71       | `docs/hw5/sessions/2026-12-03-yunhong-v1-run2-pr71.md` | `docs/hw5/yunhong/run2-review.md` |
| 3   | v2      | #69       | `docs/hw5/sessions/2026-12-03-yunhong-v2-run3-pr69.md` | `docs/hw5/yunhong/run3-review.md` |

**Project 3 use:**

- **#127:** `/clear-review 127` (`docs/sessions/2026-12-06-yunhong-pr-127-post-merge-review.md:51`, with "Called github-yunhong 8 times" right after). It was posted as PR review 6214223230 at 12/6 16:32, after the merge.
- **#100:** the skill was followed "by hand", because Claude can't invoke a user-only skill and `github-yunhong` failed to connect (`docs/sessions/2026-12-05-yunhong-p3-evidence-and-browser-checks.md:1822-1824`). The result became the #100 comment.
- **Six post-merge reviews on 12/8, 11:56–11:58** (#108, #111, #116, #117, #118, #119): each review body says "Drafted with the /clear-review v2 skill by Claude Code (Claude Opus 5.5) in Yunhong's session, with read-only gh and git commands instead of GitHub MCP … Yunhong's own check and sign-off: pending." Those are GitHub reviews 6248430199, 6248429944, 6248402844, 6248402589, 6248430480, and 6248429723. No session export covers that batch.

### Cross-use between partners

- **Plan:** `docs/sprints/sprint-2/planning.md:115`: "Ziqi runs `/clear-review` on one of Yunhong's PRs, and Yunhong runs `/fix-issue` on #47 or #44."
- **Yunhong's side:** not recorded (`docs/sprints/sprint-2/retro.md:131`). The #128 export prepared "Then type: /fix-issue 47" (`2026-12-06-yunhong-issue-128.md:332, :455`), but no export shows Yunhong invoking `/fix-issue`, and the #47 export is partial.
- **Ziqi's side:** not done. `retro.md:146` says "I haven't used Yunhong's `/clear-review` skill yet … I'll run it on one of my PRs on 12/9." The 12/9 C.L.E.A.R. comments on #146–#148 came from "a Claude Code sub-agent", not `/clear-review` (`grep clear-review` finds nothing in those comments or PR bodies).
- **Gap:** neither partner has a recorded use of the other's skill. Each skill is used repeatedly by its owner.

---

## 4. Hooks (`.claude/settings.json`, 3)

| Event       | Matcher                     | Script                                         | Lines                 | What it does                                                                                                                                                                                                    |
| ----------- | --------------------------- | ---------------------------------------------- | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PreToolUse  | `Write\|Edit\|NotebookEdit` | `.claude/hooks/protect-evidence.mjs`           | `settings.json:76-90` | Exits 2 to block an edit or overwrite of a git-tracked file under `prisma/migrations/`, `docs/plans/`, `docs/hw5/sessions/`, `docs/hw4/sessions/`, or `docs/sessions/`, naming the rule. New files are allowed. |
| PostToolUse | `Write\|Edit`               | `.claude/hooks/format-file.mjs`                | `:91-103`             | Runs the project's Prettier on the file, skips evidence folders, never blocks                                                                                                                                   |
| Stop        | none                        | `.claude/hooks/stop-tests.mjs` (timeout 300 s) | `:104-115`            | If `src/` has uncommitted changes, runs `npm test` and tells Claude to fix failures; skips when `stop_hook_active` is set (quality enforcement)                                                                 |

- Shared code is in `lib.mjs`. The table of what each hook does is in `.claude/hooks/README.md:7-11`; the summary in `CLAUDE.md:155-164`.
- Added by Yunhong in PR #85 (#51, https://github.com/Odiethebest/Fair-n-Square/pull/85), opened 12/4 14:54 and merged 12/4 17:28. Commits `4cee742` and `0512f86` (12/4 14:35).

**Tests:** `npm run test:hooks` (run now) gives 91 tests: 89 pass, 0 fail, 2 skipped.

| Run                                                         | Tests | Pass | Skipped                                           |
| ----------------------------------------------------------- | ----- | ---- | ------------------------------------------------- |
| Hooks only (`node --test ".claude/hooks/tests/*.test.mjs"`) | 49    | 47   | 2 (Windows-only path spellings, skipped on macOS) |
| Agent tests                                                 | 7     | 7    | 0                                                 |
| `.github/tests/*` (workflow tests)                          | 35    | 35   | 0                                                 |

- Hook test files: `protect-evidence.test.mjs`, `format-file.test.mjs`, `stop-tests.test.mjs`, and `helpers.mjs`.
- CI runs them as the `hooks` job, which is now a required check (see §8).
- PR #85's body reports "49 passed" on Windows, plus 7 negative controls that each broke one behavior and made a test fail.

**Evidence the hooks fired:**

- **PR #85 "Fresh-session checks"**, also in `.claude/hooks/README.md:81-91` ("Verification record (2026-12-04)"). These ran with `claude -p`, Claude Code 2.1.337, and debug logs:
  - format: `const   a={b:1}` became `const a = { b: 1 };`;
  - a committed plan was blocked with exit 2 in `auto` mode;
  - a committed migration was blocked in `bypassPermissions` mode;
  - Stop returned `decision: block` once, then didn't block again on `stop_hook_active`.
- **Stop hook firing live** in a real session: `docs/sessions/2026-12-06-yunhong-issue-44.md:465-467`: "Ran 1 stop hook … Stop hook reported a problem / There are uncommitted changes under src/ and npm test failed. Fix the failure before stopping; don't edit or weaken a test to make it pass." At `:522`, Claude explains it is leaving the test red for review (385 passed, 1 failed).
- **protect-evidence block** in `docs/sessions/2026-12-04-ziqi-issue-41-continued.md:2105-2109`: "Blocked by .claude/hooks/protect-evidence.mjs: docs/plans/kind-waddling-map.md is already tracked by git. Rule: Plans are evidence …". **Caveat:** this was the script run by hand with piped JSON during the #91 investigation, not a block of a real Edit call. No export shows a live PreToolUse block or a PostToolUse format; for those, the evidence is PR #85 and the hooks README.
- **#91 finding:** hooks resolve against `CLAUDE_PROJECT_DIR`, so a session that `cd`s into a worktree isn't covered (`CLAUDE.md:163`; PR #92, merged 12/4 22:05). The fix is to start a new session inside each worktree after `npm ci`. Sprint 1 and 2 plans adopted it (`docs/sprints/sprint-2/planning.md:109`).

---

## 5. MCP servers (`.mcp.json`, 2)

**`playwright`** (`.mcp.json:3-8`): stdio, `npx @playwright/mcp@0.0.86`.

- Added in `c1e943a` (12/2 15:12, #13). Setup guide: `docs/hw5/mcp-setup.md` (`claude mcp add --scope project playwright -- npx @playwright/mcp@0.0.86`).
- `settings.json:23-28` allowlists six read-only `mcp__playwright__*` tools.
- **HW5 use** (`docs/hw5/mcp-setup.md:75-84`; `docs/hw5/README.md:132-150`):
  - run 1: 22 calls of 8 tools;
  - run 2: 88 calls of 11 tools (response headers, CSP, Clerk sign-in on dev and production builds; log L1759–2069);
  - run 3: 10 calls of 7 tools.
- Screenshots: `docs/hw5/screenshots/` (8 criterion screenshots plus `mcp-connected.png`).
- **Project 3 use:**
  - Ziqi's #40 (`docs/sessions/2026-12-04-ziqi-issue-40.md:1688`) and #41 (`2026-12-04-ziqi-issue-41.md:1788-1831`).
  - Yunhong's #46 (`2026-12-07-yunhong-issue-46.md:1172-1409`) and #45 (`2026-12-07-yunhong-issue-45.md:1856-2029`).
  - Committed screenshot evidence "with the Playwright MCP server": `docs/p3-evidence/47-team-details/` (6 PNG, `README.md:3`), `46-progress-board/` (7 PNG), and `45-conflicts/` (11 PNG). PR bodies #135, #137, and #139 cite it.
  - The #46 check found a real bug, fixed test-first: `5f12cd3` [RED] and `a541a03` [GREEN] "stop polling when the API redirects to sign-in".
  - (`docs/p3-evidence/browser-check/` is a Playwright library script, `scripts/browser-check.cjs:12`, not MCP.)

**`github-yunhong`** (`.mcp.json:9-15`): HTTP `https://api.githubcopilot.com/mcp/`, with header `Authorization: Bearer ${YUNHONG_GITHUB_MCP_PAT}` (an env placeholder, no secret).

- Added in `d9a296b` (12/3 18:10, #52, PR #72). Setup: `docs/hw5/yunhong/mcp-setup.md:1-12`. It uses a read-only PAT.
- Screenshots in `docs/hw5/yunhong/screenshots/`: `01-github-mcp-connected.png`, `v1-run2-pr71-mcp-call.png`, `v2-run3-pr69-mcp-call.png`, and `v2-run3-pr69-audit.png`.
- **Use:**
  - HW5 run 3 recorded 9 MCP calls (`docs/hw5/yunhong/run3-review.md`).
  - The #127 review: "Called github-yunhong 8 times" (`2026-12-06-yunhong-pr-127-post-merge-review.md:53`), then "called github-yunhong 10 times" (`:58`), with more calls at `:63`, `:69`, and `:304`, and a "Run audit" of the calls at `:260-279`.
- It failed to connect on 12/5 (`2026-12-05-yunhong-p3-evidence-and-browser-checks.md:1824`, `:2053`) and was not used for the 12/8 reviews ("read-only gh and git commands instead of GitHub MCP").

---

## 6. Agents (`.claude/agents/`, 1)

**`security-reviewer`** (`.claude/agents/security-reviewer.md`, 78 lines). Frontmatter: `tools: Read, Grep, Glob`, `model: inherit` (`:1-6`).

- It reviews a saved diff against the Security rules and reports `path:line`, rule, and fix, or "No findings".
- Added by Yunhong in PR #101 (#54; commits `e953d48`, `db0d8c3`, `dcb3ab7`, 12/5 15:45–16:05; PR opened 12/5 16:03, merged 16:15). Documented in `CLAUDE.md:165-167`.

**Tests:** `.claude/agents/tests/agents.test.mjs` has 7 tests, all passing. They check read-only tools (`:46`), no frontmatter key that widens its reach (`:56`), the rules covered (`:72`), the finding format (`:90`), and that cited lines point into the file, not the diff file (`:98`). They run in `npm run test:hooks` and CI.

**Negative control:** PR #101 comment https://github.com/Odiethebest/Fair-n-Square/pull/101#issuecomment-7448093471 (12/5 16:06), "security-reviewer negative control (synthetic, not a real PR)".

- A diff seeded "one seeded violation per rule (plus a `teamId` used without Zod)".
- Result: "every seeded violation was reported, and all seven `Where` lines match the file."
- `docs/p3-evidence/README.md:58` summarizes it as a planted `requireUser()`-only query reported as a blocker.

**Output posted as PR comments:**

- #89 (Ziqi's #41), post-merge: https://github.com/Odiethebest/Fair-n-Square/pull/89#issuecomment-7447861206 (12/5 15:49). Run 1 raised one question; run 2 found nothing.
- #99: https://github.com/Odiethebest/Fair-n-Square/pull/99#issuecomment-7447860936 (12/5 15:49), "No findings".

**Output recorded in PR bodies (18 PRs):** #99, #104, #106, #107, #108, #111, #116, #117, #118, #119, #122, #123, #130, #133, #135, #137, #139, #140 (jq over `gh pr list --json body`). Findings that changed code:

- **#104:** a question on the lock re-check led to the test-first event-row lock, RED `d981302` → GREEN `d418491` (`docs/sprints/sprint-1/retro.md:61`).
- **#108:** two should-fix findings, fixed in `0aee5a0` (more env deny rules) and `0da9697` (gitleaks config named everywhere). A fourth item, outside the diff, became issue #109 (`VERCEL_TOKEN` scope).
- **#119:** two should-fix findings, fixed in `c19f3a4`.
- **#123:** one should-fix finding (Stryker copying env files), fixed.

**Limitation:** PR #101's body notes that the session that wrote the agent couldn't call it ("Agent type 'security-reviewer' not found"). Runs use `claude -p --agent security-reviewer`.

**Other agent use:** #146–#148 (open) each have a C.L.E.A.R. review comment from "a Claude Code sub-agent that read only the diff, GitHub, and the repo rules", posted from Ziqi's account on 12/9, 13:58–14:00. The comment calls itself "AI input, not the independent partner review and not a sign-off" (#146 comment 7567160815). That sub-agent isn't defined in `.claude/agents/`.

---

## 7. Worktrees and parallel development

**Worktrees seen in session headers or commands:**

- Ziqi: `/private/tmp/fair-n-square-issue-39`, `-issue-41`, `-issue-42`, and `-issue-50`. Headers: `docs/sessions/2026-12-03-ziqi-issue-50.md:3`, `2026-12-04-ziqi-issue-41.md:3`, `2026-12-05-ziqi-issue-42.md:3`; the issue-39 path appears at `2026-12-03-ziqi-issue-39.md:78-90`.
- Yunhong: `F:\projects\fns-44`, `fns-45`, `fns-46`, `fns-47`, `fns-blog`, `fns-retro`, and `fns-review-127`. Session headers: `2026-12-07-yunhong-issue-45.md:3` and `-46.md:3`. The plan table of 5 worktrees and sessions is at `2026-12-06-yunhong-issue-128.md:300-319`.
- `git worktree list` still shows `/private/tmp/fair-n-square-issue-42` (prunable).

### #41 and #42 (Ziqi, planned as the parallel pair)

- The #41 session asked "#41 和 #42 要在两个 worktree 里并行开发" ("#41 and #42 will be developed in parallel in two worktrees"; `docs/sessions/2026-12-04-ziqi-issue-41.md:52-57`).
- It created `git worktree add /private/tmp/fair-n-square-issue-41 -b feat/41-event-status` (`:136`).
- Later it created `git worktree add --no-track -b feat/42-invites /private/tmp/fair-n-square-issue-42 origin/main` and told Ziqi to start a new session there (`2026-12-04-ziqi-issue-41-continued.md:2301-2339`). The reflog puts that worktree's creation at 12/4 21:21 (`git reflog --all`, `worktrees/fair-n-square-issue-42/HEAD`).

| Feature | Commits (PST)                   | PR                               |
| ------- | ------------------------------- | -------------------------------- |
| #41     | 12/4 20:44 (`fba1d5e`) to 21:30 | #89, opened 21:08, merged 22:05  |
| #42     | 12/5 09:55 (`ac71453`) to 16:35 | #100, opened 15:57, merged 16:30 |

- **Weaker than "parallel":** #41's code was done (21:07) before #42's worktree existed (21:21). #42 had no commits until the next morning. The two were in separate worktrees but did not overlap in time.
- `README.md:422` and `docs/sprints/sprint-2/planning.md:37` call them parallel. `docs/sprints/sprint-1/retro.md:54` says "the parallel worktrees happened on 12/4–12/5".
- **Real interleaving on 12/5:** #42 in the worktree (`994897f` 10:06, `2aa99c5` 10:27) and #97 in the main checkout (`130cc6c` 10:16), from the HEAD and worktree reflogs.
- The same evening: #105 in the main checkout (17:23–17:35, PR #108) and #110 in the issue-42 worktree (18:28–18:55, PR #111). Both PRs were open at once (#108 17:41–21:15, #111 20:24–20:26).

### 12/6: #128, #47, and #44 (Yunhong), the strongest evidence

Commits on three branches interleave within 17 minutes (`git log --since/--until`):

| Time  | Commit               | Branch | What |
| ----- | -------------------- | ------ | ---- |
| 15:10 | `fd033df`            | #128   |      |
| 15:14 | `9082aa4`            | #128   |      |
| 15:18 | `d69c5f4`            | #47    |      |
| 15:20 | `07fa8e7`            | #47    | RED  |
| 15:20 | `3f09d35`            | #128   |      |
| 15:22 | `894ae45`, `9faa420` | #128   |      |
| 15:25 | `7eac08b`            | #44    |      |
| 15:27 | `96feda5`            | #44    | RED  |

- After that: #44 GREEN at 16:34 and #47 GREEN at 20:53–21:04.
- Merges of `main` into the branches: `0544b58` (feat/44, 16:41) and `ec8e3fe` (feat/47, 22:37).
- PRs merged: #130 at 15:46, #133 (#44) at 22:31, #135 (#47) at 22:59, and #134 (blog, `fns-blog`) at 23:05.

### #45 and #46 (Yunhong, 12/7)

- Separate worktrees `fns-45` and `fns-46`. Explore notes: "in the worktree `F:\projects\fns-46`" (`2026-12-07-yunhong-issue-46.md:46`) and `fns-45` (`-45.md:49`).
- **The sessions ran one after the other:**

| Feature | Session turns | Commits     |
| ------- | ------------- | ----------- |
| #46     | 12:25–14:10   | 12:26–14:20 |
| #45     | 14:29–22:05   | 14:31–22:21 |

(First and last `· done HH:MM` in each export.)

- The branches coexisted: #137 (#46) was open 12/7 13:56 to 12/8 00:45 while #45 was developed. #45 then needed `8e6eab4` "Merge main into feat/45-conflicts after #137" (12/8 00:46) for conflicts in three files (Ziqi's review 6237008596).

**Docs about worktrees:**

- `CLAUDE.md:163` (#91).
- `docs/sprints/sprint-1/retro.md:77, :93`.
- `docs/sprints/sprint-2/planning.md:109`.
- `docs/reflections/yunhong.md:19-21` ("Worktree Isolation and Multi-Agent Development").
- `README.md:422`.
- `docs/p3-evidence/README.md:27`: temporary detached worktrees were used for the RED → GREEN re-run.

**If #148 merges:** it adds 5 Ziqi exports, whose table places the 12/5–12/6 sessions in the `issue-42` worktree (12/5 16:41 – 12/6 14:23). Three of them are compacted, so they are partial.

---

## 8. Writer/reviewer, C.L.E.A.R., and AI disclosure

**Data:** 87 PRs (84 merged, 3 open, 0 closed-unmerged; `gh pr list --state all --limit 200`). Ziqi authored 53 (50 merged) and Yunhong 34 (all merged). Data fetched from:

- `gh api repos/Odiethebest/Fair-n-Square/pulls/<n>/reviews` for every PR: 131 reviews (Ziqi 32, Yunhong 8, github-actions[bot] 91);
- `gh api repos/.../issues/comments --paginate`: 42 comments.

"C.L.E.A.R." means the body says "C.L.E.A.R." or has all five headings.

**How reviews were written:** partner reviews were drafted by Claude Code in the reviewer's own session, which didn't write the PR. That is the writer/reviewer pattern with two agents and two humans. For example, review 6216637434 on #133 says: "Claude Code (Opus 5.5) checked the PR and drafted this review in a session of Ziqi's. That session didn't write any of this PR (Yunhong's session did). Ziqi decided every point below." Review 6207012785 on #99 says "written by Claude Code (Opus 5.5) in Ziqi's session at Ziqi's request … It is not the human sign-off (step 4)".

### A. Ziqi reviewing Yunhong's PRs: 24 PRs, all before merge, all as GitHub PR reviews with C.L.E.A.R.

| PR   | State                                                        | Review (PST) | Merged (PST) | AI % in PR body |
| ---- | ------------------------------------------------------------ | ------------ | ------------ | --------------- |
| #99  | COMMENTED                                                    | 12/5 16:00   | 16:06        | yes             |
| #101 | COMMENTED                                                    | 12/5 16:10   | 16:15        | yes             |
| #103 | COMMENTED                                                    | 12/5 16:47   | 16:47        | yes             |
| #104 | COMMENTED                                                    | 12/5 17:47   | 17:53        | yes             |
| #106 | COMMENTED                                                    | 12/5 17:47   | 17:57        | yes             |
| #107 | COMMENTED                                                    | 12/5 17:47   | 17:59        | yes             |
| #113 | COMMENTED (+ sign-off comment "Human sign-off: Ziqi", 21:30) | 12/5 21:20   | 21:30        | yes             |
| #122 | COMMENTED                                                    | 12/6 13:35   | 13:35        | yes             |
| #129 | APPROVED                                                     | 12/6 15:20   | 15:20        | yes             |
| #130 | APPROVED                                                     | 12/6 15:46   | 15:46        | yes             |
| #131 | APPROVED                                                     | 12/6 16:35   | 16:35        | yes             |
| #132 | APPROVED                                                     | 12/6 16:59   | 16:59        | **no**          |
| #133 | APPROVED                                                     | 12/6 22:31   | 22:31        | yes             |
| #134 | CHANGES_REQUESTED 22:31 → APPROVED 23:00                     |              | 23:05        | yes             |
| #135 | CHANGES_REQUESTED 22:49 → APPROVED 22:59                     |              | 22:59        | yes             |
| #137 | APPROVED                                                     | 12/8 00:45   | 00:45        | yes             |
| #138 | APPROVED 00:47, APPROVED 12:11                               |              | 12/8 12:12   | yes             |
| #139 | CHANGES_REQUESTED 00:49 → APPROVED 12:11                     |              | 12/8 12:11   | yes             |
| #140 | APPROVED                                                     | 12/8 21:46   | 21:52        | yes             |
| #141 | APPROVED                                                     | 12/8 12:12   | 12:12        | yes             |
| #142 | COMMENTED 12/8 12:12 → APPROVED 12/8 23:56                   |              | 12/9 13:17   | yes             |
| #143 | APPROVED                                                     | 12/8 14:13   | 14:14        | yes             |
| #144 | APPROVED                                                     | 12/8 21:54   | 21:54        | yes             |
| #145 | APPROVED                                                     | 12/8 21:46   | 21:52        | yes             |

- Yunhong's 10 PRs without any Ziqi review: #7, #9, #11, #12, #72, #73, #84, #85, #115, #136. #136 merged 12/7 12:44 with no approval (`retro.md:127`).
- **Weakness:** many reviews were submitted seconds to minutes before the merge (review, then merge). The sign-off is mostly implicit in the APPROVED state. Only #113 has an explicit "Human sign-off" comment.

### B. Yunhong reviewing Ziqi's PRs: 10 PRs, only 1 before merge

| PR   | Where                                                                     | When (PST) | Before or after merge                      | AI % in body |
| ---- | ------------------------------------------------------------------------- | ---------- | ------------------------------------------ | ------------ |
| #100 | Comment 7448368992 "C.L.E.A.R. review of #100"                            | 12/5 16:26 | Before (merged 16:30, about 3.5 min later) | yes          |
| #127 | PR review 6214223230 (`/clear-review` v2) + correction 6215087515 (19:00) | 12/6 16:32 | After (merged 15:21)                       | yes          |
| #120 | Comment 7466390060 "Post-merge partner C.L.E.A.R. review"                 | 12/6 14:43 | After (merged 13:31)                       | yes          |
| #123 | Comment 7466390351 (same)                                                 | 12/6 14:43 | After (merged 13:38)                       | yes          |
| #108 | PR review 6248430199                                                      | 12/8 11:58 | After (merged 12/5 21:15)                  | yes          |
| #111 | PR review 6248429944                                                      | 12/8 11:58 | After (merged 12/5 20:26)                  | yes          |
| #116 | PR review 6248402844                                                      | 12/8 11:56 | After (merged 12/5 22:14)                  | yes          |
| #117 | PR review 6248402589                                                      | 12/8 11:56 | After (merged 12/5 22:43)                  | yes          |
| #118 | PR review 6248430480                                                      | 12/8 11:58 | After (merged 12/5 23:08)                  | yes          |
| #119 | PR review 6248429723                                                      | 12/8 11:58 | After (merged 12/6 12:36)                  | yes          |

- The #100 comment is AI-assisted, with her own checks listed as not done (`docs/sprints/sprint-1/retro.md:70`).
- The six 12/8 reviews each say "Yunhong's own check and sign-off: pending". `retro.md:133` says none was signed off as of 12/8 22:30, and I found no later sign-off comment.
- #89 also got a post-merge `security-reviewer` comment, but that is not a C.L.E.A.R. review.
- 43 of Ziqi's 53 PRs have no partner review. Ziqi merged six of his own PRs on 12/6 without one: #119, #120, #123, #121, #124, #127 (`retro.md:142`).

**Totals:**

- Partner C.L.E.A.R. reviews on 34 PRs: Ziqi → Yunhong 24, Yunhong → Ziqi 10.
- Before merge: 25 (24 + #100). After merge: 9, all Ziqi's PRs.
- PRs with a partner C.L.E.A.R. review before merge **and** an AI % in the body: 24 (23 of Ziqi's reviews, because #132 has no %, plus #100).
- So the rubric's "2+ PRs with writer/reviewer + C.L.E.A.R. + AI disclosure" is met, but heavily one way (Ziqi reviewing Yunhong).

**Branch protection:**

- Before: as of 12/8 22:00, `main` required 0 approvals and no checks (`retro.md:127, :141`).
- Now: `gh api repos/Odiethebest/Fair-n-Square/branches/main/protection` returns 1 required approval and 10 required checks: `format`, `lint`, `typecheck`, `unit`, `hooks`, `integration`, `coverage`, `audit`, `secrets`, `organizer`. #146's body records this as changed on 12/9.
- #142 merged 12/9 13:17 before Yunhong reviewed Ziqi's parts (comment 7566127843).

### AI disclosure in PR bodies

**66 of 87 PRs** (63 of 84 merged; Ziqi 40 of 53, Yunhong 26 of 34) state an approximate % AI-generated. Examples: "About 95% AI-generated" (#85), "about 100% of the code, tests, docs …" (#89), "Approximate % AI-generated: 80%" (#138). I checked this line by line, excluding coverage, zoom, and tolerance percentages and #136's mention of the blog's figure.

Most also name the tool (Claude Code, Opus 5.5; sometimes Codex, `gh`, MCP) and the human review. #25 says it only as "Ziqi chose the six changes and approved".

**The 21 merged PRs with no %:**

- With an AI disclosure but no %: #1, #9, #32, #72, #73, #77, #80, #83, #88, #90, #93, #102, #115, #121, #132, #136. Many are session-export PRs, which say "Claude Code … committed the file … Human review: none yet."
- With no disclosure section at all: #2, #4, #11, #12, #18. These are HW4 and HW5 run 1.

**If #146–#148 merge:** 66 of 87 merged. All three state a %: #146 "80%" for Ziqi's paragraphs, #147 "80%", and #148 "100%".

### Automated C.L.E.A.R. review (`.github/workflows/ai-review.yml`)

- Workflow name `AI review` (`:6`). It runs `anthropics/claude-code-action` pinned at v1.0.295 (`:82`), with `--setting-sources user` and `--tools Read` (`:141-142`).
- The prompt requires `### Context`, `### Logic`, `### Evidence`, `### Architecture`, and `### Risk` (`:115`), as `docs/claude/clear-review.md` defines them.
- It posts with `gh pr review "$PR" --comment` (`:206`), headed "Advice for the human reviewer: not a sign-off, and it doesn't block the merge" (`:202`). Same-repo PRs only (`:23`).
- It posted 91 reviews on **50 PRs, every PR from #87 through #148**, all with the five C.L.E.A.R. sections. The first was 12/4 19:12 on #87.
- It is defined in `docs/claude/clear-review.md:28` as input for the human reviewer. It has been hardened since: #110 and PR #111, after the token incident #105 (`docs/claude/security.md`, "What the AI review can reach").
