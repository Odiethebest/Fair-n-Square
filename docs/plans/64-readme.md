# Plan: #64 README

Written in the session, not by plan mode (2026-12-06). Explore note: [`64-readme.md`](../explore/64-readme.md). Ziqi asked Claude to take the tasks that don't need Yunhong and to decide without asking, so this plan wasn't approved separately.

## Steps

0. **Explore note and this plan,** with a row in `docs/plans/README.md`.
1. **Fix the drift in `README.md`** (docs only):
   - Prerequisites: Prisma 7's Node.js range, and the Node 26 that CI and deploys use.
   - Remove the four "(with #71)" notes.
   - Testing table: add `npm run format` and `npm run build`.
   - E2E status: both specs "Written" in the CI/CD table and the Testing paragraph, with the reason they haven't run.
   - CI/CD intro: the pipeline is built.
   - Diagram and Repository Layout: assignment, invites, and status transitions in the domain; `codeql.yml` in the Actions box; `.github/` and `.githooks/` in the tree and the table; a fuller `.claude/`.
   - "Done so far": teams, invite links, and joining; the judge's E2E spec.
   - "Working with Claude Code": one line on worktrees.

## Mapping to the acceptance criteria

| #64 criterion | Step |
| --- | --- |
| What, who, production URL | Already met; nothing to change |
| Mermaid diagram | 1 (fuller domain and Actions boxes) |
| Setup from a fresh clone | 1 (Node.js version) |
| Every test and CI command, coverage scope | 1 (`format`, `build`) |
| Links: Claude Code setup, sprint docs, blog, video | 1 (worktrees line). Blog and video wait for #65, whose last criterion repeats this one |
| CLAUDE.md doesn't call the README boilerplate | Already met |

## Verification

- `npm run format:check` and `npm run lint`.
- Every relative link in the README resolves (`test -e` on each).
- The Mermaid blocks still parse: GitHub renders them on the PR's file view.
