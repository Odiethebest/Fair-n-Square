# Plan: #50 Split CLAUDE.md into modules with @imports and define C.L.E.A.R.

## Context

CLAUDE.md is a single 215-line file, and its Definition of Done asks for a "C.L.E.A.R. review" that nothing in the repo defines. Issue #50 has three parts:

- Move long sections into `docs/claude/` files, without changing any line, and pull them back in with `@` imports.
- Define C.L.E.A.R. in `docs/claude/clear-review.md`.
- Keep Prettier green.

Explore note: `docs/explore/50-claude-md-modules.md` (commit `0d6720d`).

## Answers to the open questions (from the Explore checkpoint)

1. **Import placement.** Each moved section becomes one bare import line, `@docs/claude/<file>.md`, in the place where the section was. `clear-review.md` is imported from the list at the top, next to `@docs/prd.md`.
2. **Files:**
   - `domain-rules.md` (lines 98–110)
   - `coding-conventions.md` (112–129)
   - `testing-strategy.md` (131–141)
   - `security.md` (143–153)
   - `do-dont.md` (164–180)
   - `clear-review.md` (new)

   Line numbers are from `origin/main` `3d3626f`. Each range runs from the section heading through its last text line. The blank line after each section stays in CLAUDE.md.

3. **Coding conventions** moves too. Architecture (with Database) and Domain model stay because PR #68 edits them. Definition of Done, Workflow, HW5, and Lessons learned stay. So do the intro, Commands, Tech stack, and Versions.
4. **Attribution.** Name the instructor and the published deck: John Guerra, _Claude Code Extensibility_, CS 6983, Fall 2026, Week 11, slide "The C.L.E.A.R. Framework", with the URL. No W12 notes are cited, because none were available.
5. **Adaptation.** A short section labelled as Fair-n-Square's own adaptation. A PR template and any `SKILL.md` change are out of scope.

## Step 1 of 1: Move the sections and add the C.L.E.A.R. definition (documentation, not test-first)

This is one step so the commit is atomic: every import line lands in the same commit as the file it points to, and the repo never has a dangling import. No code changes, and nothing under `src/domain` or the authorization code, so TDD doesn't apply.

**Files:**

- New: `docs/claude/domain-rules.md`, `docs/claude/coding-conventions.md`, `docs/claude/testing-strategy.md`, `docs/claude/security.md`, `docs/claude/do-dont.md`
- New: `docs/claude/clear-review.md`
- Changed: `CLAUDE.md`

**How:**

1. **Cut the modules by line range** from `git show origin/main:CLAUDE.md`, not retyped. Example: `git show origin/main:CLAUDE.md | sed -n '98,110p' > docs/claude/domain-rules.md`, and the same for each range above.
2. **Rebuild CLAUDE.md.** A Node script in the scratchpad (`split.mjs`) reads `origin/main:CLAUDE.md` and does two things:
   - It replaces each range with its one import line.
   - After line 5 (`- Product requirements and user stories: @docs/prd.md`), it inserts `- C.L.E.A.R. review: definition and how we apply it: @docs/claude/clear-review.md`.

   Result: lines 98–153 become, in order, the imports for `domain-rules`, `coding-conventions`, `testing-strategy`, and `security`, each followed by its kept blank line. Then come Definition of Done, the `do-dont` import, and `## Workflow` onward, unchanged.

3. **Write `clear-review.md`** (about 30 lines) with two parts:
   - `## C.L.E.A.R. (course definition)`. One attribution line, then the five exact labels (Context, Logic, Evidence, Architecture, Risk). Each label gets a paraphrase of the slide's prompt: project fit and conventions; correctness and edge cases; meaningful tests that verify behavior; established patterns and new dependencies; security, performance, and data exposure. The section ends with a note: "Paraphrased; replace with the slide's exact wording if we're given it."
   - `## How Fair-n-Square applies it (our own adaptation, not from the course)`. It maps each letter to this repo:
     - Context → CLAUDE.md conventions
     - Logic → domain rules and the acceptance criteria
     - Evidence → TDD history and checks that ran
     - Architecture → the three-layer rule and asking before adding a dependency
     - Risk → the security module, data visibility, and performance

     It then sets out the process:
     - The writer and the reviewer are different agents or people. The reviewer reads the diff, not the writer's summary.
     - Each finding cites evidence: a `file:line`, test output, or a command result.
     - The writer revises and replies to each finding.
     - A human team member signs off before merge. An AI agent answering a checkpoint (Codex or Claude) is not a sign-off.
     - The PR's C.L.E.A.R. section records each letter's result.
4. **Format.** Run `npx prettier --write` on the new and changed Markdown files. The moved files should come back unchanged; any byte Prettier changes in them fails AC2 and gets reported, not hidden.

**Checks (in order):**

1. **Reconstruction (AC2).** A Node script in the scratchpad (`rebuild-check.mjs`):
   - It reads the working-tree `CLAUDE.md`.
   - It removes exactly one line, the new `clear-review.md` import line, and fails if that line isn't present exactly once.
   - It replaces every remaining line that matches `^@docs/claude/([a-z-]+\.md)$` with that file's bytes.
   - It asserts that the imports appear in the order `domain-rules`, `coding-conventions`, `testing-strategy`, `security`, `do-dont`, and that each module is used exactly once.
   - It compares the result byte for byte with `git show origin/main:CLAUDE.md`, using `Buffer.equals`.

   On a mismatch, it prints the first differing offset. Expected output: `identical`.

2. **Imports resolve (AC1).** Every `@docs/...` path in CLAUDE.md exists. The script above checks this for the modules, and `test -f` checks `docs/prd.md` and `clear-review.md`.
3. **Fresh-context import check (AC1, AC3).** Run `claude -p --tools "" --no-session-persistence "<prompt>"` from the worktree. That is a new session with no tools, so it can answer only from the CLAUDE.md context it loaded. The prompt asks it to quote verbatim one line from each of the six imported files:
   - `domain-rules.md`: the first bullet under `## Domain rules`
   - `coding-conventions.md`: the first bullet under `## Coding conventions`
   - `testing-strategy.md`: the first bullet under `## Testing strategy`
   - `security.md`: the first bullet under `## Security (OWASP Top 10)`
   - `do-dont.md`: the last bullet under `## Do / Don't`
   - `clear-review.md`: the five C.L.E.A.R. labels and the sign-off sentence

   I save its answer to the scratchpad. For each quoted line, `grep -Fx` (or `grep -F` for the labels) checks it against that file on disk, so all six files have to match. I paste the probe's output and the six results into the step report. This command is not in `allow` or `deny`, so it asks for approval.

4. **Prettier (AC4).** `npx prettier --check --ignore-path /dev/null CLAUDE.md docs/claude/*.md docs/explore/50-claude-md-modules.md docs/plans/sprightly-wibbling-curry.md`. This also covers the plan, which `.prettierignore` normally skips. Then `npm run format:check`.
5. **npm checks.** `npm run typecheck`, `npm run lint`, `npm test`. No code changes, so they should stay green. `node_modules` and the generated Prisma client are already prepared in this worktree.
6. **Show the diff** (`git --no-pager diff` plus `git status -sb` for the untracked files), then STOP before committing (manual approval).

**Commit after approval (by path):**

```text
docs(claude): split CLAUDE.md into modules and define C.L.E.A.R. (#50) [plan 1/1]
```

**After the commit, before any push: trial merge with PR #68.** This runs after the commit because before it, `HEAD` doesn't include the implementation.

1. Run `git fetch origin pull/68/head`, then `git merge-tree --write-tree HEAD FETCH_HEAD`. Exit status 0, with no conflict lines, means a clean merge.
2. Run `git show <tree>:CLAUDE.md` on the tree it prints, and confirm the merged CLAUDE.md has all three:
   - PR #68's new `CHECK`-constraint bullet in Database
   - PR #68's rewritten Domain model bullets
   - all six of our import lines

The fetch updates only `FETCH_HEAD`: no branch is created, and nothing is checked out. I report the result before asking to push.

## Permission check (`.claude/settings.json`)

- Nothing the plan runs is in `deny`. In particular: no `curl`, no `rm -rf`, no force-push, and no `.env` reads.
- `git commit` and `git push` are in `ask`.
- `git fetch`, `git merge-tree`, `node`, `npx prettier`, and `claude -p` aren't listed, so each one prompts.
- The scratchpad scripts write only inside the scratchpad directory.

## Browser check (Step 6 of /fix-issue)

Skipped: nothing the browser shows or receives changes.

## Out of scope / follow-ups

- `/fix-issue` Step 7 looks for C.L.E.A.R. in CLAUDE.md. Changing the skill is Ziqi's HW5 decision.
- Move Architecture and Domain model into modules after PR #68 merges.
- A GitHub PR template with a C.L.E.A.R. section.
