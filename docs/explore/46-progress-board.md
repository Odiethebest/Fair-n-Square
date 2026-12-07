# Explore: #46 live progress board for organizers (US6)

2026-12-07 · Explore phase (read-only) · Issue #46 · Branch `feat/46-progress-board`, from `main` at b3823bf, in the worktree `F:\projects\fns-46`. #44 (`src/domain/anomaly.ts`) is on `main`, so the sprint plan's condition for starting #46 holds.

## Summary

The full version, not the smaller `router.refresh()` one: an organizer-only query, a `GET` route that returns it as JSON, and a page whose Client Component polls that route every 5 seconds. Nothing new in the schema.

## What already exists

- `detectAnomalies(assignments, scale)` in `src/domain/anomaly.ts` takes `scoring.ts`'s `Assignment` (`judgeId`, `teamId`, `weightedScore` or null) and returns `{ missing, flat, outliers }` keyed by judge membership ID.
- Turning an assignment's scores into a weighted score with the rubric's weights (and ignoring criteria not in the rubric) is inline in `buildEventRanking` (`src/domain/event-ranking.ts:40-52`). #46 needs the same step, so it moves into an exported helper that both call, instead of being copied.
- `getAssignmentsPage` (`src/server/queries/assignments.ts`) shows judges by number in the order they joined (no User table), never their IDs. The board does the same.
- `requireEventRole` calls `notFound()`, which Next 16 serves as a 404 from a Route Handler too (`node_modules/next/dist/docs/.../not-found.md`, "Serving a 404 from a Route Handler"). Clerk's `auth.protect()` on a signed-out `fetch` (not a page or a Server Action) also calls `notFound()` (`@clerk/nextjs/dist/esm/server/protect.js`), so a signed-out poll gets the same 404 as a non-member.
- `RouteContext<"/api/events/[eventId]/progress">` is a generated global, like `PageProps`.

## Criteria → tests

| #46 criterion                                                               | Test                                                                                                                                                                             |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Submitted vs assigned judges per team, teams per judge, with #44's flags    | `src/domain/progress.test.ts`: counts per team and judge; missing, flat, and outlier flags by judge number; unsubmitted scores ignored; criteria outside the rubric ignored      |
|                                                                             | `tests/integration/progress.test.ts`: the organizer's `GET` returns that DTO with `Cache-Control: no-store`, and no judge membership or Clerk ID, and nothing from another event |
| A Client Component polls the API about every 5 seconds and updates in place | Hand check in the browser: change a submission in the database and see the board change without a reload; the network panel shows a request every ~5 s                           |
| Organizer-only: judges, team members, non-members, other events, signed out | Integration: each gets the same `notFound()` from `requireEventRole` (logged once), a malformed ID too; signed out throws from the Clerk stub                                    |
| No assignments → empty state                                                | Domain: no assignments gives zero counts and no flags; integration: an event with teams and judges but no assignments; the page shows the empty state (hand check)               |

## DTO

```
{ id, name, status, judgesPerTeam,
  teams:  { teamId, name, submitted, assigned, missingJudges: number[], outliers: { judge, weightedScore, othersMean }[] }[],   // order added
  judges: { number, submitted, assigned, flat: { weightedScore } | null }[] }                                                 // order joined
```

Judges appear only by number. The board is organizer-only; it must not be reused for a team-facing view.

## Results (2026-12-07)

| Check                                                                  | Result                                                                                                                                   |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| REFACTOR (`779dfd3`)                                                   | Ranking, scoring, and anomaly unit tests (51) and the results and team-results integration tests (25) pass before and after, unedited    |
| RED (`16f9584`)                                                        | Domain 9 of 10 fail on assertions (the import check was shown to fail by importing `@/server/db`); integration 9 of 9 fail on assertions |
| GREEN (`ddb8fa9`, `17d5481`)                                           | 10 of 10 and 9 of 9; no test edited                                                                                                      |
| `npm run test:mutation`                                                | 95.77% overall; `progress.ts` 100% after `3144200` killed the outlier-sort mutants and a pre-existing gap in `event-ranking.ts`          |
| `security-reviewer` sub-agent                                          | No findings                                                                                                                              |
| Browser check ([evidence](../p3-evidence/46-progress-board/README.md)) | All four criteria pass at 375 px and desktop; one defect found and fixed (`5f12cd3` RED, `a541a03` GREEN)                                |

**Correction to the plan:** a signed-out poll doesn't get a 404. In the browser, Clerk answers it with a 307 toward sign-in. The board now fetches with `redirect: "manual"` and stops on the resulting opaque redirect, as it does on a 401, 403, or 404.

## Not changed

The schema, migrations, `detectAnomalies`, the assignments and results pages, and `manage/page.tsx` except one link (sprint plan: that page gets only links).
