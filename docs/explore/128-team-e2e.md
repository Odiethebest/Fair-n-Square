# Explore: #128 a team sees its results after release (E2E)

2026-12-06 · Explore phase (read-only) · Issue #128 · Branch `test/128-team-e2e`, from `main` at 0dc6dc6, in the worktree `F:\projects\fns-128`. Yunhong moved the start forward from 12/7 because of limited availability.

## Summary

The team page works (#60, PR #106) and has integration tests. The E2E harness from #61 and the phone pattern from #62 already run green in the `E2E` job (run 47709592605). So #128 is one spec and its data, with no app change.

## What exists

- **Team page** (`src/app/events/[eventId]/team/page.tsx`):
  - before release: the team's details and "Results appear here after the organizers release them.";
  - after release: a "Ranking" list (`#1`… or "Unranked", with "(your team)" on the caller's row), "Your scores by criterion" (averages to one decimal), and "Judges' comments".
- **Query** (`src/server/queries/team-results.ts`): `requireEventRole(eventId, ["TEAM"])`. The team comes from the caller's membership. Before `RELEASED` it reads no assignments or scores (`canTeamSeeResults`, `src/domain/team-results.ts:5`).
- **Domain** (`buildTeamResults`, `src/domain/team-results.ts:62`): ranks by `teamScores` (normalized), with the mean weighted score as the tie-break. It returns no judge field.
- **Harness:** `e2e/support/db.ts`, `env.ts`, `release-day.ts` (`deleteEvent`); `e2e/judge-score-mobile.spec.ts` for the 375 px pattern and the no-sideways-scroll check.

## Acceptance criteria → plan

| #128 criterion                                                                                         | How                                                                                                                 |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| RELEASED: ranking in normalized order with "(your team)", own per-criterion averages, judges' comments | `e2e/team-results-mobile.spec.ts`, test 1, on data from `e2e/support/team-day.ts`                                   |
| CLOSED: details and the "Results appear…" message; no ranking, averages, or comments                   | Test 2, on the same data with status `CLOSED`                                                                       |
| No judge user ID or member ID in the HTML                                                              | Both tests check `page.content()` against every judge's `userId` and `EventMember.id`                               |
| Data fails if the rule is skipped; the user's team sits where the orders disagree                      | The test user's team is Comet: 2nd by normalized score, 3rd by raw mean (see below)                                 |
| 375 px, no sideways scroll                                                                             | `test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true })`, plus the scroll check        |
| Reuses the one E2E user, TEAM role only, own data, deleted afterwards, no new secrets                  | The event's organizer and judges are made-up user IDs; `afterEach` deletes the event                                |
| Passes in `E2E`; the PR shows it fails once when its rule breaks, then reverts                         | CI run on the PR. A temporary commit makes `buildTeamResults` rank by raw mean, the run fails, and a revert follows |
| Testing strategy and README list the team path as done                                                 | Docs step                                                                                                           |

## Data

Two judges on a 1–10 scale, the factories' 60/40 rubric (Impact, Execution), `judgesPerTeam` 1:

| Team                         | Judge   | Impact        | Execution | Weighted | Comment                                |
| ---------------------------- | ------- | ------------- | --------- | -------- | -------------------------------------- |
| Aurora                       | lenient | 10            | 10        | 10       | "Aurora: polished demo."               |
| Beacon                       | lenient | 8             | 8         | 8        | "Beacon: clear pitch."                 |
| **Comet** (test user's team) | strict  | 2             | 7         | 4        | "Comet: strong idea, rough execution." |
| Delta                        | strict  | 2             | 2         | 2        | "Delta: needs a working demo."         |
| Echo                         | lenient | not submitted |           |          |                                        |

- **Normalized:** each judge gives z = +1 and −1, so the order is 1 Aurora, 2 Comet, 3 Beacon, 4 Delta (ties go to the higher mean weighted score), then Echo unranked.
- **Raw mean** would put Beacon (8) before Comet (4), so a page that ranked by raw mean fails on rows 2 and 3, exactly where the test user's team is.
- Comet's averages are Impact 2 and Execution 7. Different values check per-criterion averages rather than the weighted score.
- The other teams' comments must not appear.

## Choices

- **No `[RED]` tag.** The page already works, so the spec is committed as `test(e2e):`, like #61's and #62's specs. The can-fail check proves it can fail.
- **Can-fail break: rank by raw mean, not by visibility.** #128 suggests "results returned before RELEASED" as an example break. Pushing that to a PR branch would deploy a preview that shows results early, so the PR breaks the ranking instead. That's harmless, and it's the rule criterion 4 targets. The CLOSED test still guards visibility on every run.
- **The spec can't run locally:** this machine has no E2E Clerk secret key, and CLAUDE.md says Claude never gets it. It runs in the `E2E` job.

## Results (2026-12-06, before CI)

- `npx playwright test --list` lists 4 tests in 3 files; the two new ones are in `e2e/team-results-mobile.spec.ts`.
- The data was checked without Clerk: a throwaway integration test (not committed) built the same event in a local Postgres and called `getTeamPage` for Comet's member. Both statuses gave what the spec expects (2/2 passed). With `buildTeamResults` changed to rank by raw mean, it failed on rows #2 and #3; the change was reverted.
- The spec itself has not run yet: it runs only in the `E2E` job. The PR links the green run and the can-fail run.

## Results in CI (2026-12-06)

- **Green:** the `E2E` run on `b46651b` ([47715305490](https://github.com/Odiethebest/Fair-n-Square/actions/runs/47715305490)) passed 4 of 4, including both team tests.
- **Can fail:** `3f09d35` made `buildTeamResults` rank by raw mean. Its `E2E` run ([47715660364](https://github.com/Odiethebest/Fair-n-Square/actions/runs/47715660364)) failed the RELEASED test on row #2, `"#2Beacon"` instead of Comet, and the retry failed the same way. The CLOSED test and the other specs passed. `9faa420` reverted it.
