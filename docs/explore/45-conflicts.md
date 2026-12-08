# Explore: #45 judges and organizers declare conflicts of interest (US3)

2026-12-07 · Explore phase (read-only) · Issue #45 · Branch `feat/45-conflicts`, from `main` at e501de4, in the worktree `F:\projects\fns-45`.

## Summary

`Conflict` already exists (#38): one row per judge and team in an event, `declaredBy` `JUDGE` or `ORGANIZER`, composite foreign keys that keep the judge and team in the event, and cascades from the event, team, and judge membership. Only the demo seed writes conflicts, and `assignJudges` (#43) already skips conflicted pairs. #45 adds the write paths, two pages, and a rule for a conflict declared after assignment. No migration and no new dependency.

## Status of the open questions

The issue's three questions are still open on 2026-12-07: the issue has no comments, Sprint 2 standups (#126) have none, and the sprint plan says #45 starts only once Ziqi and Yunhong settle them. Yunhong approved the recommended answers in the plan on 2026-12-07, and Ziqi can object in review (they touch #43's assignment and the visibility rules, which are Ziqi's).

## Dependencies

- **#44 (merged, `ee30793`):** no overlap. Anomaly flags don't read conflicts.
- **#47 (merged, `599e385`):** the team's description, table number, and demo URL stay judge-visible only on assigned teams. The conflicts page shows team names only.
- **PR #137 (#46, open):** adds a "Progress" link to `manage/page.tsx`, the same place #45 adds "Conflicts". Whichever merges second resolves the one-line conflict. The progress board reads assignments, so an assignment removed by a conflict simply drops out of it. No code dependency.
- **#43 (merged):** `src/domain/assignment.ts` counts an existing pair toward k even if conflicted, and its explore note leaves to #45 what a late conflict does. With the recommended answer to Q3, no conflicted pair keeps an unsubmitted assignment, so `assignJudges` needs no change.

## What exists

- **Schema** (`prisma/schema.prisma:120`): `Conflict` with `@@unique([eventId, judgeId, teamId])`. The foreign key proves only that `judgeId` is a member of the event, so server code must check the role is `JUDGE`.
- **Assignment action** (`src/server/actions/assignments.ts`): locks the event row with `updateMany` on an allowed status, then reads conflicts and assignments. `submitScores` takes the same lock. A conflict write that takes it too is serialized with both, so a run can't assign a pair while it's being conflicted, and a submission can't land on an assignment being removed.
- **Scores are written only on submit** (`src/server/actions/judging.ts`): an unsubmitted assignment has no `Score` rows, so deleting it loses nothing.
- **Judge numbering** (`src/server/queries/assignments.ts`): no User table, so organizers see judges as "Judge N" in join order. No code deletes an `EventMember`, so numbers are stable.
- **Patterns:** #47's action (`src/server/actions/team.ts`: role, parse, domain, lock re-check in a transaction, `revalidatePath`) and #57's 404 for a client `teamId` outside the caller's scope.
- **Factories:** `createConflict` and `createAssignment` in `tests/factories.ts` check the judge's role.

## Acceptance criteria → plan

| #45 criterion                                                                                                  | How                                                                                                                                                                  | Test                                                                                                                                                          |
| -------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A judge declares a conflict with one of the event's teams; stored as `JUDGE` and shown in their list           | `declareOwnConflict` (judge from the caller's JUDGE membership, team checked in the event); `getJudgeConflicts`; page `/events/[eventId]/judge/conflicts`            | Integration: row stored with `declaredBy: JUDGE` and the caller's membership; the query marks it                                                              |
| An organizer declares or removes a conflict for any judge–team pair in their event                             | `declareConflict` and `removeConflict` (judge must be a JUDGE member of the event, team in the event); `getConflictsPage`; page `/events/[eventId]/manage/conflicts` | Integration: declare stores `ORGANIZER`; remove deletes judge- and organizer-declared rows; another event's judge or team → 404, nothing written              |
| A judge can't declare or see another judge's conflicts; team member, non-member, other event's member rejected | Judge actions ignore any client `judgeId`; the judge query filters by the caller's membership                                                                        | Integration per role for each action and query: 404 logged once; signed out throws; a posted `judgeId` is ignored; another judge's conflict isn't in the list |
| The same pair twice doesn't create a duplicate                                                                 | Inside the locked transaction: an existing row means "already declared", nothing written; the unique index backs it                                                  | Integration: twice by the judge, and judge then organizer, each leave one row (the first `declaredBy` stays)                                                  |
| Judge pages work at 375 px                                                                                     | Same single-column layout as the judge list                                                                                                                          | Browser check at 375 px with Playwright MCP, no sideways scroll                                                                                               |

## Edge cases

- **Conflict on an assigned pair (Q3):** unsubmitted → the assignment is removed in the same transaction and the organizer re-runs "Assign judges" to fill the gap; submitted → refused (`conflict_after_submission`), nothing changes.
- **Locked status:** declaring or removing outside `DRAFT`/`JUDGING` → `conflicts_locked`, logged without the user.
- **Removing a conflict** doesn't recreate the removed assignment; a later run may assign that judge again.
- **Client IDs:** the organizer's form posts the judge's membership ID and the team ID; both are checked against the event before any write. The Clerk user ID never reaches the browser.
- **Markup in team names** renders as React text.

## Risks

- **Visibility change (Q1):** judges see every team's name in the event, not only assigned teams. `domain-rules.md` changes with this PR; Ziqi owns `docs/claude/` and is told in the PR.
- **Assignment rule change (Q3):** a conflict can now delete an unsubmitted assignment. `assignJudges` is unchanged; the domain-rules line on #43 is updated.
- **Shared file:** `manage/page.tsx` gets one link, which conflicts textually with PR #137's link.

## Results (2026-12-07)

| Check                                                             | Result                                                                                                                                                                                                                  |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RED (`d63c5d0`)                                                   | Unit 17 of 22 and integration 77 of 79 failed on assertions; the 7 that matched the stubs failed once the stubs were flipped, then the stubs were reverted. No failure came from setup                                  |
| GREEN (`5b11fd8`, `8618bb2`, `96a17f9`)                           | Domain 10 of 10, parsers 12 of 12, integration 79 of 79; no test edited                                                                                                                                                 |
| Found by RED                                                      | `submitScores` threw Prisma's P2025 when a conflict removed its assignment after it was read. Fixed in `96a17f9` with `updateMany` and the 404                                                                          |
| Regression                                                        | Judging (44) and assignments integration tests pass unedited; `npm run test:coverage` 775 of 775, 96.64% lines                                                                                                          |
| `npm run test:mutation`                                           | 95.65% overall; `conflicts.ts` 100% (36 of 36 killed)                                                                                                                                                                   |
| `security-reviewer` sub-agent                                     | No rule broken. One question: a team or judge from another event gets the 404 without a denial log, as `submitScores` does for an unassigned team. Left as is for consistency; listed in the PR as a possible follow-up |
| Browser check ([evidence](../p3-evidence/45-conflicts/README.md)) | 13 of 13 pass at 375 px and 1280 px                                                                                                                                                                                     |
