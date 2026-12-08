# Plan: #46 live progress board for organizers (US6)

Written in the session, not by plan mode (2026-12-07), following Sprint 2's plan (`docs/sprints/sprint-2/planning.md`). Explore note: [`46-progress-board.md`](../explore/46-progress-board.md).

## Steps

0. **Explore note and this plan,** plus a row in `docs/plans/README.md`.
1. **[REFACTOR] shared weighted scores:** move `buildEventRanking`'s inline "scores → weighted score with the rubric's weights" into an exported `weighAssignments(criteria, assignments)` in `src/domain/scoring.ts` that returns `Assignment[]` (null when unsubmitted). `buildEventRanking` uses it; its tests stay green unchanged, run before and after the change. Judges are numbered by the same order as `getAssignmentsPage` (`createdAt`, then `id`).

Approved by Yunhong on 2026-12-07, with the two decisions (judges by number; a signed-out poll gets the same 404) and the additions above.
2. **[RED] tests,** then **stop for Yunhong's review:**
   - `src/domain/progress.test.ts` (`buildProgressBoard`): per-team and per-judge submitted/assigned; missing judges by number; outliers and flat judges from `detectAnomalies`, by number; a team with no assignments is 0 of 0; no assignments at all gives zeros and no flags; criteria outside the rubric are ignored; an assignment whose judge isn't a JUDGE member is skipped; the import check.
   - `tests/integration/progress.test.ts` (the `GET` route, through `getProgressBoard`): the organizer gets the DTO with `Cache-Control: no-store`, without judge membership or Clerk IDs, and nothing from another event; an event with no assignments; judge, team member, non-member, another event's organizer, and a malformed ID → the same 404, logged once; signed out → throws.
   - Stubs for `progress.ts`, the query, and the route, so RED fails on assertions, not imports.
3. **GREEN, domain:** `src/domain/progress.ts`.
4. **GREEN, server:** `getProgressBoard` in `src/server/queries/progress.ts` (`requireEventRole(eventId, ["ORGANIZER"])` first, then one read, then the domain) and `src/app/api/events/[eventId]/progress/route.ts` (`Response.json` with `Cache-Control: no-store`).
5. **UI:** `manage/progress/page.tsx` (Server Component, first render from `getProgressBoard`) and a `ProgressBoard` Client Component that polls the route every 5 s with chained `setTimeout`, keeps the last data and shows a notice when a poll fails, stops polling for good after an authorization failure (404 or 401), clears its timer and aborts the request in flight on unmount, and shows the empty state. One link on `manage/page.tsx`. Hand check at 375 px and on desktop, and that a change in the database shows up without a reload.
6. **Docs:** README status rows, the explore note's results.

## Not changed

The schema and migrations, `detectAnomalies`, the assignments and results pages, and anything else on `manage/page.tsx`.

## Verification

`npm run typecheck`, `lint`, `format:check`, `npm test`, `npm run test:integration` (database `fns_46_test`, used by no other worktree, in the local `postgres:17` container on `localhost:55432`; never Neon), `npm run test:mutation` on the new domain code, and the `security-reviewer` sub-agent on the diff. CI green, and Ziqi's review before merge. The PR isn't merged in this session.
