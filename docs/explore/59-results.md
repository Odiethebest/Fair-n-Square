# Explore: #59 Organizers see the normalized ranking and release the results (US7)

2026-12-05 · Explore phase (read-only) · Issue #59 · Branch `feat/59-results`, from `main` at 46a9bcf, in the worktree `/private/tmp/fair-n-square-issue-42`. #43 is open as PR #116 and not merged; #59 doesn't depend on it.

## Summary

The scoring rules already exist and are tested: `weightedScore`, `zScores`, `teamScores`, and `rankTeams` in `src/domain/scoring.ts` (with the invariance properties). Releasing already exists: `changeEventStatus` in `src/server/actions/events.ts` moves `CLOSED → RELEASED` through `transitionStatus` (#41), and the manage page shows a "Release results" button in `CLOSED`. What's missing is an organizer's view of the ranking: a domain function that turns the event's teams, criteria, and assignments into rows with rank, team score, mean weighted score, and submission counts; an organizer-only query; and the page `/events/[eventId]/manage/results` with the release button. No migration.

## What exists

- **Scoring** (`src/domain/scoring.ts`): `teamScores` takes `{ judgeId, teamId, weightedScore | null }[]` and returns each team's mean z over its submitted assignments; a team with no submissions is absent. `rankTeams` takes `{ teamId, score, meanWeightedScore }[]` and returns ranks with shared ranks for full ties (1, 1, 3), scores within 1e-9 equal.
- **Team results** (`src/domain/team-results.ts`, Yunhong's, #60): `buildTeamResults` does the same pipeline for a team's view (weighted scores from criteria weights, `teamScores`, `rankTeams`), but returns only ranks and names, never scores, and only after `RELEASED`. Its query (`src/server/queries/team-results.ts`) loads teams, criteria, and assignments with scores in three reads. The organizer view needs the numbers too, so it can't reuse the result as is.
- **Release** (`src/server/actions/events.ts`, `changeEventStatus`): organizer only; parses `to` with `parseChangeEventStatusForm`; checks the move with `transitionStatus`; writes with an optimistic `updateMany` on the old status; then `redirect("/events/<id>/manage")`. `src/app/events/[eventId]/manage/status-actions.tsx` asks for confirmation before releasing.
- **Integration test patterns:** `tests/integration/event-status.test.ts` checks the redirect through its digest (`NEXT_REDIRECT;<type>;<url>;307;`) and the five rejected callers. `tests/integration/team-results.test.ts` builds scored assignments with `createAssignment` plus `testDb.score.create`.
- **Demo seed** (`prisma/seed.mts`): a `JUDGING` event with 6 teams, 4 judges, submitted and pending reviews, and a ranking that normalization reorders (Quiet Hours and Paper Trail swap). A good demo for this page.
- **Docs that list #59 as planned:** `README.md` (the feature table's "page planned (#59)", and `/events/[eventId]/manage`'s "results planned").

## What the acceptance criteria need

| AC                                                                                                                                                           | Change                                                                                                                                                                               | How to check it                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| An organizer sees every team ranked, with rank, team score, mean weighted score, and number of submitted assignments; teams with no submissions are unranked | `buildEventRanking` in a new `src/domain/event-ranking.ts`, built on `scoring.ts`. `getResultsPage` in `src/server/queries/results.ts`. The page `/events/[eventId]/manage/results`. | Domain unit tests (examples and properties). Integration test of the query on scored data.                      |
| In `CLOSED`, "Release results" moves the event to `RELEASED` with #41's transition                                                                           | The results page shows the release form in `CLOSED`, posting to `changeEventStatus`.                                                                                                 | Integration test: releasing from the results page lands back on it.                                             |
| Every other role and other events' members are rejected; before `RELEASED`, only organizers read the ranking                                                 | `requireEventRole(eventId, ["ORGANIZER"])` in the query, in every status.                                                                                                            | Integration tests for a judge, a team member, a non-member, another event's organizer, and a signed-out caller. |

## Choices to make

1. **Where the release lands.** `changeEventStatus` always redirects to the manage page. Releasing from the results page would leave it. Option: an optional `returnTo` field that only accepts `"results"` (a Zod enum, so it can't become an open redirect), and the action redirects to `/events/<id>/manage/results`. Otherwise the same action and checks.
2. **Ranking before close.** Organizers see everything in their event, so the page shows the ranking in every status, labeled provisional until judging closes. It helps during judging and matches the progress-board story (#46).
3. **Assigned count.** Showing "submitted n of m" (m = assignments) tells the organizer why a team is unranked or thinly scored; it costs nothing extra.
4. **Reusing `buildTeamResults`.** It belongs to Yunhong (#60) and returns no numbers. A new function keeps #59 out of her file; the shared pipeline is about ten lines. A later refactor could make `buildTeamResults` call `buildEventRanking`.

The plan, [`59-results.md`](../plans/59-results.md), approved in plan mode on 2026-12-05, takes option 1 (`returnTo`), shows the ranking in every status (2), shows "n of m" (3), and adds a new function (4).

## Risks and limits

- **Floating point.** Team scores are means of z-scores; the page rounds to two decimals, and the domain tests compare with a tolerance.
- **Shared files:** the manage page (a "Results" link), `README.md`, and `docs/plans/README.md` also change in PR #116 (#43). Whichever merges second resolves the conflicts.
- **No `.env` in the worktree** for a browser check, as in #43.
