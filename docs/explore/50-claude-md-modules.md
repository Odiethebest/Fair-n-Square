# Explore: #50 Split CLAUDE.md into modules with @imports and define C.L.E.A.R.

2026-12-03 · Explore phase (read-only) · Issue #50

## Summary

CLAUDE.md is 215 lines in one file. Five long sections move unchanged into files under `docs/claude/`: Domain rules, Coding conventions, Testing strategy, Security, and Do / Don't. Each moved section is replaced, at the same spot in CLAUDE.md, by a bare import line, so the loaded context keeps its order. A new file, `docs/claude/clear-review.md`, has two parts:

1. The C.L.E.A.R. definition, paraphrased from the instructor's published English slide.
2. How Fair-n-Square applies it in PR reviews, marked as our own adaptation.

CLAUDE.md imports `clear-review.md` from its top list, next to `@docs/prd.md`.

Some sections stay in CLAUDE.md:

- Architecture (with its Database subsection) and Domain model, because open PR #68 edits them.
- HW5 and Lessons learned, which the checkpoint answer said to keep inline.
- The short sections.

## What exists

- `CLAUDE.md` (215 lines). Its section headings and line ranges on `origin/main` (`3d3626f`), with what happens to each:

  | Lines   | Section                                         | Decision                        |
  | ------- | ----------------------------------------------- | ------------------------------- |
  | 1–7     | Title, intro, `@docs/prd.md` list               | stays; gains `clear-review.md`  |
  | 8–32    | `## Commands`                                   | stays                           |
  | 33–45   | `## Tech stack`                                 | stays                           |
  | 46–54   | `## Versions are newer than most training data` | stays                           |
  | 55–87   | `## Architecture` (Database, decisions)         | stays (PR #68)                  |
  | 88–97   | `## Domain model`                               | stays (PR #68)                  |
  | 98–111  | `## Domain rules`                               | moves → `domain-rules.md`       |
  | 112–130 | `## Coding conventions`                         | moves → `coding-conventions.md` |
  | 131–142 | `## Testing strategy`                           | moves → `testing-strategy.md`   |
  | 143–154 | `## Security (OWASP Top 10)`                    | moves → `security.md`           |
  | 155–163 | `## Definition of Done`                         | stays                           |
  | 164–181 | `## Do / Don't`                                 | moves → `do-dont.md`            |
  | 182–188 | `## Workflow`                                   | stays                           |
  | 189–200 | `## HW5: custom skill and MCP`                  | stays                           |
  | 201–215 | `## Lessons learned`                            | stays                           |

- Each range above ends with the blank line before the next heading. That blank line stays in CLAUDE.md after the import line, so each module file holds the section's text and nothing after it.
- The only import so far is line 5: `- Product requirements and user stories: @docs/prd.md`. It works: this session loaded `docs/prd.md` into context through it. An import path resolves relative to the file that contains it. Imports inside code spans are ignored, so the new import lines must be bare text, not code.
- C.L.E.A.R. appears in CLAUDE.md only in Definition of Done ("a C.L.E.A.R. review"), and nothing defines it. `.claude/skills/fix-issue/SKILL.md` Step 7 writes "Not done: this repo doesn't define C.L.E.A.R. yet." when CLAUDE.md has no definition. That skill is Ziqi's HW5 and is out of scope here.
- No W12 notes were available in this checkout. No file mentions W12, and `docs/hw5/notes-ziqi.md`, which CLAUDE.md names, is not here. The definition comes from the published slide instead, which the issue allows.
- Prettier:
  - `npm run format:check` runs `prettier --check .`, and `.prettierrc.json` is `{}`.
  - `.prettierignore` skips `package-lock.json`, `docs/hw4/sessions/`, `docs/hw5/sessions/`, and `docs/plans/`. The new plan is therefore checked separately, with `--ignore-path /dev/null`.
  - CLAUDE.md already passes, so blocks moved byte for byte should pass too. The module files start with a `##` heading, which Prettier accepts.
- Open PR #68 (`feat(db): add the judging data model (#38)`) changes CLAUDE.md in two hunks:
  - It adds a bullet at the end of `### Database (Prisma 7 + Neon)`.
  - It rewrites the `## Domain model` bullets. This hunk ends with an unchanged blank line, then `## Domain rules` as context.

  Our change starts at the `## Domain rules` line, so the two don't overlap. The plan confirms this with `git merge-tree`.

### C.L.E.A.R. source (checked on the course site, 2026-12-03)

- **Deck:** "Claude Code Extensibility", subtitle "Skills · Hooks · MCP · Sub-agents", by John Guerra, for CS 6983, Fall 2026. The HTML title is "CS 6983: Claude Code Extensibility — Skills, MCP, Hooks & Sub-agents". The title slide says "CS 6983 · Week 11". URL: <https://johnguerra.co/lectures/aiCoding_fall2026/11_Claude_Code_Extensibility/>. The slides have no anchors of their own.
- **Slide:** "The C.L.E.A.R. Framework", in the section "Code Review for AI-Generated Code". The labels are **Context, Logic, Evidence, Architecture, Risk**. What each prompt asks about:
  - Context: fit with the project's architecture and conventions.
  - Logic: correct business logic, and edge cases.
  - Evidence: tests exist and actually verify the behavior.
  - Architecture: established patterns, and new dependencies.
  - Risk: security, performance, and data exposure.
- **Week number:** the issue says "W12 notes", but the published deck says Week 11. We cite the deck as published.

## What the acceptance criteria need

| AC                    | Change                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | How to check it                                                                                                                                                                                                     |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC1 modules + imports | `docs/claude/domain-rules.md`, `coding-conventions.md`, `testing-strategy.md`, `security.md`, `do-dont.md`. Each moved section in CLAUDE.md becomes the single line `@docs/claude/<file>.md`.                                                                                                                                                                                                                                                                            | Every import target exists. In a fresh session, the imported text shows up in the loaded CLAUDE.md context.                                                                                                         |
| AC2 lines unchanged   | Each block moves exactly as it was, heading included (`## Domain rules` stays `##`). The files are cut by line range, not retyped.                                                                                                                                                                                                                                                                                                                                       | A script removes the one new `clear-review.md` import line, puts each `@docs/claude/…` file's contents back where its import line was, and compares the result byte for byte with `git show origin/main:CLAUDE.md`. |
| AC3 clear-review.md   | Part 1 is the course definition: the five exact labels, each prompt paraphrased, credited to the instructor and the deck (title, course, Fall 2026, Week 11, URL). Part 2 is "Fair-n-Square's adaptation (our own, not from the course)": a writer and a reviewer who work independently, findings that each cite evidence, a revision pass, and sign-off by a real person before merge. An AI agent (Codex or Claude) answering a checkpoint doesn't count as sign-off. | Read it against the slide text above. Prettier passes.                                                                                                                                                              |
| AC4 Prettier          | No other files change. The explore note and the plan are the only additions.                                                                                                                                                                                                                                                                                                                                                                                             | `npx prettier --check --ignore-path /dev/null` on every Markdown file the PR touches, then `npm run format:check`. Also `npm run lint`, `npm run typecheck`, `npm test` (no code changes, so they stay green).      |

## Decisions (checkpoint answers)

1. **Import placement:** each moved section becomes a bare `@docs/claude/<file>.md` line where it was. `clear-review.md` is imported from the top list as `- C.L.E.A.R. review: definition and how we apply it: @docs/claude/clear-review.md`.
2. **File names:** `domain-rules.md`, `coding-conventions.md`, `testing-strategy.md`, `security.md`, `do-dont.md`, `clear-review.md`.
3. **Coding conventions** moves too, to `coding-conventions.md`, with its import in the same spot.
4. **Attribution:** name the instructor and the published Fall 2026 Week 11 deck.
5. **Adaptation:** short, as proposed.
6. **Out of scope:** a PR template, and changes to `SKILL.md`.

Out of scope (follow-ups for the PR):

- `/fix-issue` Step 7 still looks in CLAUDE.md for a C.L.E.A.R. definition; after this PR, the definition arrives through an import. Whether the skill should change is Ziqi's HW5 call.
- Moving Architecture and Domain model after PR #68 merges.
- A GitHub PR template with a C.L.E.A.R. section.

## Files read

- `gh issue view 50`, `gh pr view 68` (files), `gh pr diff 68` (CLAUDE.md hunks).
- CLAUDE.md and `docs/prd.md` (loaded into context), the heading list of `CLAUDE.md` (`grep -n`), `.prettierignore`, `package.json` (format scripts), and `docs/explore/15-security-headers.md` (for the note's format).
- A repo search for `C.L.E.A.R.` and `W12` (results above).
- The course deck at the URL above, read through a web-fetch subagent.
