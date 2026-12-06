# Explore: #43 Assign judges to teams automatically (US4)

2026-12-05 · Explore phase (read-only) · Issue #43 · Branch `feat/43-assign-judges`, from `main` at 46a9bcf, in the worktree `/private/tmp/fair-n-square-issue-42`. #41, #42, #57, and #60 have merged, so events have statuses, teams and judges join by invite, judges score their assignments, and teams see released results.

## Summary

The schema already has `Assignment` (unique per event, judge, and team) and `Conflict`, so no migration is needed. Nothing creates assignments yet except the demo seed, which writes fixed pairs. #43 adds the assignment rules to `src/domain/assignment.ts` (test-first, with fast-check properties), an organizer-only action and query in `src/server`, and the page `/events/[eventId]/manage/assignments`, linked from the manage page.

## What ran on `main` at 46a9bcf (in the worktree)

| Check                      | Result                                                                               |
| -------------------------- | ------------------------------------------------------------------------------------ |
| `npm run typecheck`        | Pass                                                                                 |
| `npm test`                 | 15 files, 307 tests pass                                                             |
| `npm run test:integration` | 12 files, 193 tests pass, against the local Homebrew Postgres 15 on `localhost:5433` |

There is no `.env` in the worktree, so the dev server and a browser check need the user's keys.

## What exists

- **Schema** (`prisma/schema.prisma`):
  - `Assignment`: `eventId`, `judgeId` (the judge's `EventMember` row, composite FK to `EventMember(id, eventId)`), `teamId` (composite FK to `Team(id, eventId)`), `comment`, `submittedAt`, `@@unique([eventId, judgeId, teamId])`. Deleting a judge's membership or a team cascades to its assignments and their scores.
  - `Conflict`: one per judge and team in an event, `declaredBy` `JUDGE` or `ORGANIZER`. Only the seed writes conflicts; #45 (optional) adds declaring them.
  - The foreign key proves only that `judgeId` is a member of the event, so server code must read judges with `role: "JUDGE"` (CLAUDE.md, "Checks the database doesn't make").
  - `Event.judgesPerTeam` (k) is set when the event is created and can't be edited.
  - `EventMember` has no display name: there is no User table, only the Clerk user ID. No code calls Clerk's Backend API for names, and the demo seed's judges (`user_demo_judge_1`…) aren't Clerk users at all.
- **Domain style:** results are `{ ok: true, value } | { ok: false, errors: { code, path }[] }`; limits are named constants; `now` and seeds are passed in (CLAUDE.md: no `Date.now()` or `Math.random()` in `src/domain`). fast-check 4.10 is installed and used in five domain test files.
- **Locks with the generated client:** `submitScores` (`src/server/actions/judging.ts`) re-checks the event's status inside an interactive transaction with `tx.event.updateMany({ where: { id, status: "JUDGING" } })`, which row-locks the event until commit. A status change in progress waits, so no write lands after a close. The same pattern can serialize assignment runs.
- **Action and page patterns:** organizer actions call `requireEventRole(formData.get("eventId"), ["ORGANIZER"])` first (`src/server/actions/invites.ts`, `events.ts`). An action that returns a result to show (not a redirect) lets the client call `router.refresh()` afterwards (`add-team-form.tsx`), because `refresh()` from `next/cache` throws when an integration test calls the action directly (#41).
- **Judges see assignments in any status:** `getJudgeAssignments` lists the judge's teams whatever the status; only editing is locked to `JUDGING` (`canEditSubmission`).
- **Integration tests:** `tests/integration/event-status.test.ts` and `invites.test.ts` show the rejection pattern (a judge, a team member, a non-member, another event's organizer, and a signed-out caller; each 404 logs one `authz_denied`). `tests/factories.ts` has `createAssignment` and `createConflict`, which check the judge's role.
- **Docs that list #43 as planned:** `README.md` lines 47 and 176.

## The algorithm

Judges have no capacity limit, so a team can always be filled if it has k eligible judges, whatever the other teams take. Teams don't compete for judges, and a greedy pass can't paint itself into a corner. So:

1. Sort judge and team IDs, so the result doesn't depend on the order the database returned them.
2. Keep the existing assignments of judges and teams still in the input. They count toward k and set each judge's starting load.
3. For each team, the eligible judges are those not conflicted with it and not already assigned to it. If fewer than k − (its existing judges) are eligible, the team is an error. If any team is, return every such team and assign nothing.
4. Go through the teams in an order shuffled by a seeded PRNG. For each, shuffle its eligible judges with the same PRNG, stable-sort them by current load, take as many as it needs, and add one to each one's load.

**Load spread.** With no conflicts and no existing assignments, every judge's load is m or m + 1 before each team. Taking the k least loaded keeps it so: if c judges are at m and c ≥ k, the loads stay in {m, m + 1}; if c < k, all c move up and so do k − c at m + 1, leaving {m + 1, m + 2}. So max − min ≤ 1 holds at the end. This needs k ≤ the number of judges, which step 3 already requires.

**Seed.** A PRNG such as mulberry32 takes a 32-bit seed. The server can derive it from the event ID with a string hash, so a run is reproducible for an event and different across events. The shuffle per team gives teams varied panels; a fixed tie-break order would give every third team the same three judges when there are six judges and k = 3.

## What the acceptance criteria need

| AC                                                                                  | Change                                                                                                                                                                                                                                                                                                                                                           | How to check it                                                                                                                                                                                                                                                                                    |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hard rules: exactly k distinct judges; never conflicted; error naming a short team  | `assignJudges(input)` in `src/domain/assignment.ts` returns the new pairs, or `{ code: "not_enough_judges", path: ["teams", teamId] }` for every team that can't be filled, with nothing assigned.                                                                                                                                                               | Example tests, and fast-check properties over random judges, teams, conflicts, and k.                                                                                                                                                                                                              |
| Soft rules: load spread ≤ 1; same input and seed, same output; re-run fills gaps    | Least-loaded greedy, the seeded PRNG, and existing assignments as input.                                                                                                                                                                                                                                                                                         | Properties: spread ≤ 1 with no conflicts; the same output for the same input and seed, and for the input in another order; a re-run on its own result adds nothing; after a team is added or a judge removed, a re-run adds pairs only for the teams that need them and keeps every existing pair. |
| fast-check properties for each hard rule and the load spread                        | As above.                                                                                                                                                                                                                                                                                                                                                        | `npm test`.                                                                                                                                                                                                                                                                                        |
| An organizer runs "Assign judges" and sees each team's judges; other roles rejected | `assignJudges` action in `src/server/actions/assignments.ts` and `getAssignmentsPage` in `src/server/queries/assignments.ts`, both `requireEventRole(…, ["ORGANIZER"])`. The action reads judges, teams, conflicts, and assignments inside a transaction that first row-locks the event, then writes the new pairs. Page `/events/[eventId]/manage/assignments`. | Integration tests: the organizer assigns, re-runs, hits a short team, and a locked status; the judge, team member, non-member, other organizer, and signed-out caller are rejected by the action and the query, and nothing changes.                                                               |

## Open questions in the issue, and proposed answers

Ziqi asked Claude on 2026-12-05 to make these decisions itself. The plan, [`bubbly-tinkering-mochi.md`](../plans/bubbly-tinkering-mochi.md), adopts the answers below and was approved in plan mode.

1. **Statuses for running the assignment.** Proposed: `DRAFT` and `JUDGING`. Organizers assign before opening judging, and teams and judges can still join during judging (invites work in every status, #42), so a re-run then fills their gaps. After `CLOSED` no judge can score, so new assignments would only add missing scores; reopening returns to `JUDGING`. A rule in `src/domain` (`canAssignJudges`), like `canEditSubmission`.
2. **A conflict declared after assignment.** #43 never deletes an assignment, because deleting one deletes the judge's scores. An existing assignment stays put and counts toward k, even if a conflict for that pair is added later; the hard rules apply to the pairs #43 creates. #45 decides what declaring a conflict does to an existing assignment (for example, delete it if it isn't submitted, so a re-run fills the gap).

Other choices:

- **Judge labels.** No names exist to show, and the seed's judges have none in Clerk either. The page labels judges "Judge 1", "Judge 2", … in the order they joined, and marks the signed-in organizer's own judge row "(you)". Real names from Clerk can follow in another issue.
- **All or nothing.** If any team can't be filled, nothing is written, so the organizer fixes the event (invites more judges) and runs it once more.
- **Concurrency.** Two runs at once (a double click, two organizers) could each pick different judges for the same gap and give a team k + 1. Row-locking the event first serializes runs, and the second one then sees the first one's pairs.

## Risks and limits

- **A judge removed mid-judging.** There's no way to remove a judge in the app yet; deleting the membership row (by hand) cascades their assignments away, and a re-run fills the gap. The tests simulate this by deleting the row.
- **Load balance with conflicts or existing assignments** is best effort; the ≤ 1 bound is only promised with no conflicts on a first run, as the domain rule says.
- **No `.env` in the worktree** for a browser check; the page is an organizer page, not a judge page, so the 375 px check isn't required, but it should still lay out on a phone.
- **Shared files:** `README.md`, `docs/claude/domain-rules.md` (a new line on assignment statuses), and the manage page. Yunhong's open work may touch them; whichever PR merges second resolves conflicts.

## Results (2026-12-05, after steps 0–8)

All eight plan steps landed on `feat/43-assign-judges`, one commit per step, with RED and GREEN separate for steps 1–6. There were no review stops between RED and GREEN (Ziqi's 2026-12-05 decision).

| Check                                                                      | Result                                                                                           |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `npm run typecheck`, `lint`, `format:check`                                | Pass                                                                                             |
| `npm test`                                                                 | 16 files, 335 tests pass (28 in `assignment.test.ts`)                                            |
| `npm run test:integration`                                                 | 13 files, 218 tests pass (25 in `assignments.test.ts`)                                           |
| `npm run test:coverage`                                                    | 29 files, 553 tests; 95.95% lines overall, 99.64% in `src/domain`, 100% lines in `assignment.ts` |
| `npm run build` with placeholder DB URLs and a dummy Clerk publishable key | Compiles; `/events/[eventId]/manage/assignments` is dynamic                                      |

The `security-reviewer` sub-agent read the diff at `b8e1394` (steps 0–7) and reported no findings. It didn't run anything, and it couldn't test whether the row lock serializes two runs at once.

`test:coverage` first failed with "Cannot find dependency '@vitest/coverage-v8'": the worktree's `node_modules` predated #63. `npm ci` fixed it; nothing else changed.

What happened along the way:

- **Tests that passed on their first run** were checked by temporarily breaking the code, then reverting, as the 2026-11-20 lesson asks: "same input and seed, same result" and "unsigned 32-bit seed" (step 3), "ignores pairs no longer in the input" and "names a team whose gap can't be filled" (step 4), and `canAssignJudges` for `CLOSED` and `RELEASED` (step 5). Each RED commit body says how.
- **A wrong test, fixed before GREEN.** Step 4's "after teams are added" property assumed a re-run always succeeds. Against the GREEN code fast-check found no judges, no teams, k = 1, then one new team, where the hard rule requires an error. The test was fixed in its own RED commit, run against the old code, before the GREEN commit; the GREEN commit didn't touch the test.
- **A vacuous test, tightened in RED.** The integration test "only JUDGE rows are assigned" passed against the stub because the stub wrote no rows; it now also expects 6 rows.
- `tests/factories.ts`: `createMember` takes an optional `createdAt`, as `createTeam` does, so the judges' join order (their numbers) is fixed in tests.

Not verified here:

- The page in a browser, because the worktree has no `.env` with Clerk keys. Manual check: run `npm run db:seed`, sign in as `SEED_USER_ID`, open the demo event's manage page, then Assignments; the seeded teams already have their judges, so pressing Assign judges should say "Nothing changed"; add a team on Teams and invites and run it again to see it get 3 judges.
- Not covered by tests: two runs at the same instant (the row lock is the same pattern as `submitScores`, which also has no concurrency test).
