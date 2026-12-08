# Plan: #45 judges and organizers declare conflicts of interest (US3)

Written in the session, not by plan mode (2026-12-07). Explore note: [`45-conflicts.md`](../explore/45-conflicts.md).

## Decisions (Yunhong approved all five on 2026-12-07; Ziqi can object in review)

Q1 and Q3 change the visibility and assignment rules in `docs/claude/domain-rules.md`, which Ziqi owns, so the PR lists them for Ziqi's review.

1. **Q1, what a judge sees before assignment:** the ID and name of every team in the event, nothing else. The description, table number, and demo URL stay limited to assigned teams.
2. **Q2, withdrawing:** judges can't withdraw a conflict; they ask the organizer, who can remove any conflict. This is the smallest version that meets the criteria, and it stops a judge from undoing a conflict an organizer declared.
3. **Q3, a conflict on an assigned pair:** if the assignment isn't submitted, it's removed in the same transaction (it has no scores), and the organizer re-runs "Assign judges" to fill the gap. If it's submitted, the conflict is refused (`conflict_after_submission`) and nothing changes, so no submitted score is deleted.
4. **When:** declaring and removing are allowed while the event is `DRAFT` or `JUDGING`, the statuses in which assignment runs. Otherwise `conflicts_locked`.

5. **Smaller choices:** the organizer's form posts the judge's membership ID (checked server-side), not the judge number; a judge's list also marks conflicts the organizer declared for them ("Declared by the organizer").

## Steps

0. **Explore note, this plan, and a row in `docs/plans/README.md`.** Commit after approval.
1. **[RED] tests and stubs,** then **stop for Yunhong's review** (each must fail on an assertion):
   - `src/domain/conflicts.test.ts`:
     - `canEditConflicts`: true for `DRAFT` and `JUDGING`, false for `CLOSED` and `RELEASED`.
     - `planConflictDeclaration({ alreadyDeclared, assignment })`: no assignment → create; unsubmitted → create and remove it; submitted → `conflict_after_submission`; already declared → nothing to do.
   - `src/server/validation/conflict-form.test.ts`: cuid `teamId` (and `judgeId` for the organizer form); anything else → `invalid_request`.
   - `tests/integration/conflicts.test.ts`:
     - `declareOwnConflict`: stored as `JUDGE` for the caller's membership; a posted `judgeId` is ignored; twice → one row; after the organizer's → one row, `ORGANIZER` kept; unsubmitted assignment removed; submitted → refused, unchanged; `CLOSED` and `RELEASED` → `conflicts_locked`; another event's team → 404.
     - `getJudgeConflicts`: every team by name with only the caller's conflicts; another judge's conflict absent; no description, table number, or demo URL in the DTO.
     - `declareConflict` and `removeConflict` (organizer): any pair, `ORGANIZER`; duplicate → one row; remove deletes either source; a judge ID that is a TEAM or organizer-only member, or another event's judge or team → 404 and nothing written; locked statuses.
     - `getConflictsPage`: conflicts with judge numbers and team names.
     - Regression with #43: after a conflict removes an assignment, re-running `assignJudges` fills the gap with another judge, never the conflicted one.
     - Atomicity: if the conflict insert fails after the assignment was deleted (a conflicting row committed by a writer that doesn't take the event lock), the transaction rolls back and the assignment is still there.
     - Concurrent score submission (Yunhong's addition at approval):
       - a declaration that starts while a submission holds the event lock waits, then sees the submission and refuses; the scores stay;
       - a submission that read its assignment before a conflict removed it gets the 404 and writes no score (today `submitScores` would throw Prisma's P2025, so `src/server/actions/judging.ts` changes in GREEN);
       - a submission after the conflict removed the assignment gets the 404.
     - Preservation: every refusal (submitted, locked, wrong role, other event) leaves the assignment, comment, submission time, and scores unchanged.
     - Authorization, for every action and query: each wrong role (organizer-only or team member for judge code; judge or team member for organizer code), a non-member, another event's member, and a malformed event ID → the same 404, logged once; signed out → throws.
2. **GREEN, domain:** `src/domain/conflicts.ts`.
3. **GREEN, form parser:** `src/server/validation/conflict-form.ts`.
4. **GREEN, server:** `src/server/queries/conflicts.ts` and `src/server/actions/conflicts.ts`. Each action: `requireEventRole`, parse, check the judge and team belong to the event, then a transaction that locks the event row on an allowed status (as `assignJudges` and `submitScores` do), reads the conflict and assignment, applies the domain plan, and writes; `revalidatePath` on the affected pages. The conflict insert and the assignment delete share that one transaction. `submitScores` updates its assignment with `updateMany` and returns the 404 when the row is gone.
5. **UI:** `/events/[eventId]/judge/conflicts` (team list with a "Declare conflict" button per team, mobile-first) and `/events/[eventId]/manage/conflicts` (judge and team selects, list with "Remove"). One link on the judge page and one on the manage page. Error codes mapped to messages.
6. **Docs:** `docs/claude/domain-rules.md` (a Conflicts rule, the Visibility change, the #43 line), README status row, explore note results.
7. **Browser check** with the Playwright MCP server against `next dev` on a local database used only for it: a judge declares at 375 px, sees the mark, and the assigned unsubmitted team leaves their list; the organizer declares and removes; refusals show their messages; no sideways scroll; no console errors. Evidence in `docs/p3-evidence/45-conflicts/`.

## Not changed

The schema and migrations, `assignJudges` (domain and action), the results and progress code, `requireEventRole`, and the factories. `submitScores` changes only for the removed-assignment race above.

## Verification

`npm run typecheck`, `lint`, `format:check`, `npm test`, `npm run test:integration` against a dedicated local database (`fns_45_test` in the `fns-test-pg` container, never Neon; the browser check uses a separate `fns_45_browser`; both belong to a role made for #45, whose password goes only into a scratchpad file and is never printed or committed), `npm run test:coverage`, `npm run test:mutation` (check `conflicts.ts` survivors), and the `security-reviewer` sub-agent on the diff. Then the PR with AI disclosure; Ziqi's C.L.E.A.R. review before merge. Nothing is merged from this session.
