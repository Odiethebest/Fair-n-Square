# Explore: #57 Judges see their assigned teams and score them on a phone

2026-12-06 · Explore phase · Issue #57 · Branch `feat/57-judge-scoring` from `main` at 976d45f

## Findings

1. **Data model (#38):** `Assignment` has `judgeId` (the judge's `EventMember` row), `teamId`, `comment`, and `submittedAt`. `Score` has `assignmentId`, `criterionId`, and an integer `value`, unique per (assignment, criterion). `Score` has no `eventId`, so server code must check that each criterion belongs to the assignment's event (CLAUDE.md, "Checks the database doesn't make").
2. **Dependencies:** #38, #39, #40, and #41 are merged. The seed (#40) creates judges, teams, and assignments, so this doesn't wait for #43 (assignment) or #42 (invites, PR #100 open). Nothing here touches files #100 changes, except that both add a link to a page.
3. **Patterns to follow:**
   - `changeEventStatus` (`src/server/actions/events.ts`): `requireEventRole` → Zod parser in `src/server/validation/` → domain → conditional write.
   - `create-event-form.ts`: Zod checks shape and the `MAX_FORM_FIELD_LENGTH` cap, and `entered` echoes the raw fields so a failed submit keeps what was typed.
   - Integration tests (`tests/integration/event-status.test.ts`): factories, `signInAs`, the real `notFound()` digest, and snapshots of the touched tables.
4. **`/events` already returns each event's roles** (`MyEventDto.roles`), so the page can show a "Score teams" link for judges without changing `listMyEvents`, which #100 also edits.
5. **Visibility:** judges see only their assigned teams and their own scores. The judge pages show a team's name, table number, and description, never other judges' scores. The demo URL is left out until #47 adds the `http`/`https` check.

## Decisions

1. **Locking** is `canEditSubmission(status)` in `src/domain/judging.ts`: only `JUDGING`.
2. **Score validation** is `validateScoreSubmission(rubric, input)` in the same file. It checks the criteria from the database, so values for other IDs are ignored and a criterion of another event can't be written. Codes: `score_missing`, `score_not_integer`, `score_out_of_range`, and `comment_too_long` (`MAX_COMMENT_LENGTH` = 2000, after trimming). Every failure is reported. The comment is trimmed, and a blank one is stored as null.
3. **A team not assigned to the judge** gets `notFound()`, the same as a missing team or a malformed `teamId`. The assignment lookup filters on `judge: { userId, role: "JUDGE" }`.
4. **Submitting again while `JUDGING`** replaces the scores and comment, and sets `submittedAt` to the new time.
5. **The write re-checks the lock:** an interactive transaction first updates the assignment only `where event.status = JUDGING`. If no row matches, it writes nothing and returns `submission_locked`, so a close that lands after the first check still wins.
6. **A locked edit is logged** as `{ msg: "submission_locked", eventId, status }`, with no user or judge ID.
7. **After a successful submit,** redirect to `/events/[eventId]/judge`, where the team shows as submitted.
