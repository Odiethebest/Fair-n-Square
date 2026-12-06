# #64 README: explore note

Issue #64 · Branch `docs/64-readme` (from `main` 180047f, after #123) · 2026-12-06

## Summary

The create-next-app README was replaced piece by piece as features landed, so most of #64 is already done. What's left is drift: a wrong Node.js version, leftover "(with #71)" notes from before #71 merged, E2E status words that claim more than has run, and lists that miss what landed later (assignment, invites, status transitions, `.github/`). The blog and video links can't exist before #65, which repeats that criterion.

## The criteria against `main`

| #64 criterion                                                                                                        | State on `main`                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What the app does, who it's for, the production URL                                                                  | Done: the tagline, Overview, and "Live app" line                                                                                                                                                     |
| A Mermaid diagram with the browser, Next.js on Vercel (`app` → `server` → `domain`), Clerk, Neon, and GitHub Actions | Done, in Architecture. The domain box lists only rubric, scoring, normalization, ranking, and access; the Actions box leaves out `codeql.yml`                                                        |
| Setup from a fresh clone: env names, `db:generate`, migrations, the seed, the dev server, the gitleaks hook          | Done, in Quickstart, but Prerequisites says "Node.js 20.9 or later". That is Next.js 16's minimum (`>=20.9.0`); Prisma 7.10.1 needs `^20.19 \|\| ^22.12 \|\| >=24.0`, and CI and deploys use Node 26 |
| Every test and CI command, and the coverage scope                                                                    | Almost: the Testing table has every `test*` script, typecheck, lint, and `format:check`, but not `npm run format` or `npm run build` (which the E2E tests run). Coverage scope is there              |
| Links to the Claude Code setup, the sprint docs, the blog, and the video                                             | Claude Code setup and sprint docs: done. Blog and video: they don't exist yet; the README says they come with #65, whose last criterion is "The README links to the blog post and the video"         |
| CLAUDE.md stops describing the README as boilerplate                                                                 | Done: CLAUDE.md calls it the setup and human-facing overview. No file in `CLAUDE.md`, `README.md`, or `docs/claude/` says "boilerplate" or "create-next-app"                                         |

## Drift found

1. **Node.js version** in Prerequisites (above).
2. **"(with #71)"** in four places (the tree, Repository Layout, the env table, and the Testing table). PR #71 (#39) merged on 2026-12-04, so the integration tests and factories exist.
3. **E2E status.** The CI/CD table calls the organizer spec "Done" and the judge spec "Written", and the Testing paragraph says the organizer's path "runs". Neither spec has run: the `E2E` job stops at config load until the Clerk test application's secret and variables exist. `docs/claude/testing-strategy.md` already says "Written" for both (#122).
4. **"The GitHub Actions pipeline is being built in Sprint 1 and 2."** It is built.
5. **Lists that miss later work:**
   - the diagram's domain box and Repository Layout's `src/domain/` row leave out assignment and status transitions (`assignment.ts`, `event-status.ts`), and the box also leaves out invites;
   - the tree and Repository Layout have no `.github/` (five workflows and their tests in `.github/tests/`) or `.githooks/`, and describe `.claude/` as "settings and skills" only;
   - "Done so far" leaves out adding teams, invite links, and joining (#42), and the judge's E2E spec.
6. **Worktrees** aren't mentioned in "Working with Claude Code". #41 and #42 were each built in their own git worktree (`docs/sessions/2026-12-04-ziqi-issue-41.md`, `docs/sessions/2026-12-05-ziqi-issue-42.md`), and CLAUDE.md's Hooks section says what the hooks don't cover there.

Every relative link in the README resolves to a file or folder in the repo (checked with `test -e` on each).

## Not changed

- The Sprint 2 line ("the judging path … and the deliverables") is the sprint's plan; Sprint 2 planning on 12/7 decides what it holds.
- The Sprint 1 retro link waits for #121.
- The blog and video links wait for #65.
