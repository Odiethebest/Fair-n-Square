# Plan: #57 Judges see their assigned teams and score them on a phone

Issue #57 · Branch `feat/57-judge-scoring` · Explore note: `docs/explore/57-judge-scoring.md`

Written in the session rather than saved by plan mode, so it has a descriptive name. The session ran autonomously at Yunhong's request: the `[RED]` commits record their failing runs, but no human reviewed them before `[GREEN]`.

## Steps

1. **Domain, strict TDD** (`src/domain/judging.ts`): `[RED]` tests for `canEditSubmission` and `validateScoreSubmission` against a stub, then `[GREEN]`. Tests that pass against the stub are proved by a temporary mutation in GREEN.
2. **Parser** (`src/server/validation/score-form.ts`): Zod checks `teamId` as a cuid, the score fields (`score.<criterionId>`, at most 50, each a short string), and the comment against `MAX_FORM_FIELD_LENGTH`. It turns a blank score into null, an integer string into a number, and anything else into NaN. `entered` echoes the raw values. Unit tests.
3. **Server, test-first** (`[RED]` integration tests, then `[GREEN]`):
   - `getJudgeAssignments(eventId)` and `getScoringForm(eventId, teamId)` in `src/server/queries/judging.ts`.
   - `submitScores` in `src/server/actions/judging.ts`.
   - Tests: the happy path; resubmitting; each locked status writes nothing and logs without personal data; invalid scores keep what was typed; an unassigned or missing team is a 404; a team member, a non-member, an organizer who isn't a judge, a judge and an organizer of another event, and a signed-out caller are rejected.
4. **UI:** `/events/[eventId]/judge` (list) and `/events/[eventId]/judge/[teamId]` (form, a Client Component with `useActionState`), mobile-first; a "Score teams" link on `/events` for judges.
5. **Docs:** README features and routes, CLAUDE.md where a new rule appears, and the plans index.

## Verification

- `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, `npm run test:integration` (local `postgres:17`), `npm run build`.
- CI on the PR.
- Manual (needs Clerk sign-in, so a human): with `npm run db:seed`, open both judge pages at 375 px, submit a score, and see the team marked submitted.
