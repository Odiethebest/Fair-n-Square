# Plan: #59 Organizers see the normalized ranking and release the results (US7)

Issue #59 · Branch `feat/59-results` (worktree `/private/tmp/fair-n-square-issue-42`, from `main` 46a9bcf) · Explore note: `docs/explore/59-results.md`

File name: plan mode gave this session's plan the name `bubbly-tinkering-mochi.md`, which #43's plan already uses on its branch (PR #116). Both PRs adding the same path would conflict, so after approval this file is renamed `docs/plans/59-results.md`, and the index row says why.

## Context

Judges can score (#57) and teams see released results (#60), but the organizer has no way to see the ranking before deciding to release it: the manage page only offers a "Release results" button. #59 is step 6 of the main path in #37, and Yunhong's demo video needs it. The scoring rules (`weightedScore`, `teamScores`, `rankTeams` in `src/domain/scoring.ts`) and the release transition (`changeEventStatus`, #41) already exist. The outcome: on `/events/[eventId]/manage/results` an organizer sees every team with its rank, team score, mean weighted score, and submissions (unranked teams listed after), and in `CLOSED` releases the results from there.

## Decisions (Claude's, at Ziqi's request; recorded in commits and the PR)

1. **Ranking in every status.** Organizers see everything in their event, so the page shows the ranking in `DRAFT`, `JUDGING`, `CLOSED`, and `RELEASED`, labeled provisional while judging is open.
2. **Release stays on the page.** `changeEventStatus` gets an optional `returnTo` field whose only allowed value is `"results"` (a Zod enum, so it can't redirect anywhere else); with it, the action redirects to `/events/<id>/manage/results`. Everything else about the action stays the same.
3. **Submissions as "n of m".** Each row carries submitted and assigned counts.
4. **A new domain function** instead of changing Yunhong's `buildTeamResults`; a later refactor can share the pipeline.

## Design

### Domain: `src/domain/event-ranking.ts` (strict TDD)

- `buildEventRanking({ teams: {id,name}[], criteria: {id,weight}[], assignments: {judgeId, teamId, submitted, scores: {criterionId, value}[]}[] })` returns rows `{ teamId, name, rank: number | null, score: number | null, meanWeightedScore: number | null, submitted: number, assigned: number }`:
  - weighted scores from the criteria weights (`weightedScore`), scores of unknown criteria ignored, as `buildTeamResults` does;
  - `score` from `teamScores`, ranks from `rankTeams`, `meanWeightedScore` over the team's submitted assignments;
  - ranked rows by rank, then name; then unranked rows (no submissions; `rank`, `score`, `meanWeightedScore` null) by name.

### Server

- `src/server/queries/results.ts` `getResultsPage(eventId)`: `requireEventRole(eventId, ["ORGANIZER"])` in every status; reads the event (id, name, status, scale), teams, criteria, and assignments with scores; returns `{ id, name, status, scaleMin, scaleMax, canRelease, rows }`. `canRelease` is `nextStatuses(status).includes("RELEASED")` from `src/domain/event-status.ts`. No judge IDs in the DTO.
- `src/server/validation/event-status-form.ts`: `returnTo: z.enum(["results"]).optional()`; a missing field is allowed, any other value is `invalid_request`.
- `src/server/actions/events.ts` `changeEventStatus`: redirect to `/events/<id>/manage/results` when `returnTo` is `"results"`, else the manage page as now.

### UI (plain Tailwind; works on a phone)

- `src/app/events/[eventId]/manage/results/page.tsx`: back link, title, event name, a provisional note unless `CLOSED` or `RELEASED`, the table (Rank, Team, Team score to 2 decimals, Mean weighted score to 2 decimals on the scale, Submitted "n of m"); unranked rows show "Unranked" and dashes. A short note on what the team score means (mean z-score; 0 is a judge's average).
- The release button reuses `StatusActions` from `src/app/events/[eventId]/manage/status-actions.tsx` with `targets={["RELEASED"]}` and a new optional `returnTo` prop that adds the hidden field; it keeps the confirmation. Shown only when `canRelease`; in `RELEASED` the page says the results are released.
- The manage page gets a "Results" link next to "Teams and invites".

### Docs

`README.md` (#59 done, the new route), `docs/plans/README.md` (a row), and the explore note's Results.

## Steps (one commit each; `(#59)` and `[plan n/5]`)

0. `docs(results)`: explore note, this plan (renamed), the index row.
1. **Domain.** [RED] `src/domain/event-ranking.test.ts` with a stub: examples (two judges, three teams; a team with no submissions is unranked with nulls; counts of submitted and assigned; unknown criteria ignored; a full tie shares a rank; ranked by rank then name, unranked by name) and fast-check properties (every team appears once; rank is null exactly when submitted is 0; ranked rows come first with non-decreasing ranks; ranks between 1 and the number of ranked teams; scores match `teamScores` within 1e-9). [GREEN].
2. **Release returns to the results page.** [RED] in `tests/integration/event-status.test.ts`: `returnTo=results` redirects to the results page after `CLOSED → RELEASED`; an unknown `returnTo` is `invalid_request` and changes nothing; without it, the redirect is unchanged (already covered). [GREEN] parser and action.
3. **Query.** [RED] `tests/integration/results.test.ts` with a stub: the organizer sees rows from scored data (ranks, scores within tolerance, counts, an unranked team), `canRelease` true only in `CLOSED`, nothing from another event, and the ranking in `JUDGING` too; a judge, a team member, a non-member, another event's organizer, and a signed-out caller are rejected (each 404 logged once). [GREEN].
4. **UI:** the results page, `StatusActions`' `returnTo` prop, the manage page link; `npm run build` with placeholders.
5. **Docs:** README and the explore note's Results.

As in #43: no review stops between RED and GREEN; a test that passes on its first run is checked by breaking the code and reverting, and the commit says so.

## Verification

- Per step: the touched test file, then `npm test` before each GREEN commit.
- Integration tests on the local Homebrew Postgres 15 (started for the run, stopped after): `TEST_DATABASE_URL="postgresql://odieyang@localhost:5433/fair_n_square_test" npm run test:integration`.
- Before done: `typecheck`, `lint`, `format:check`, `npm test`, `test:integration`, `test:coverage`, `build` with placeholders, and the `security-reviewer` sub-agent on `git --no-pager diff main...HEAD`.
- Not possible here: a browser check (no `.env`). The PR lists the manual steps: seed, sign in as `SEED_USER_ID`, open Results on the demo event (in `JUDGING`, so provisional), close judging, release from the results page.
- Push and the PR only when Ziqi asks.
