# Plan: #41 Open, close, reopen, and release an event

Issue #41 · Branch `feat/41-event-status` from `main` at 7e877de · Worktree `/private/tmp/fair-n-square-issue-41` (#42 is built at the same time in its own worktree and session) · Explore note: `docs/explore/41-event-status.md`.

## Context

Every event is created in `DRAFT`, and nothing can move it on, so judging can't open and results can't be released. #57 (scoring locks), #59 (release), and #60 (team results) all depend on the status. This issue adds the status rule to `src/domain`, test-first, an organizer-only Server Action that applies it, and buttons on the manage page. The rubric has no edit path yet, so "editable only in `DRAFT`" becomes a domain predicate that future rubric writes must call, plus a note on the manage page.

## Decisions (approved by the user before planning)

- Opening judging has no preconditions here. #41 implements only DRAFT → JUDGING, JUDGING → CLOSED, CLOSED → JUDGING, and CLOSED → RELEASED. Whether assignments must be complete first is #43's call; it can add the check to the domain function.
- Rubric lock: a domain predicate, test-first, and a note on the manage page. No rubric edit form.
- This session builds #41 only.

## Design

- **Domain** (`src/domain/event-status.ts`, new):
  - `EVENT_STATUSES`: the four statuses as a `const` tuple (`satisfies readonly EventStatus[]`), for Zod and the tests. `EventStatus` stays in `src/domain/rubric.ts`.
  - `transitionStatus(from, to)` returns `{ ok: true, value: to }` or `{ ok: false, errors: [{ code: "transition_not_allowed", path: ["status"] }] }`, the shape `validateEventDraft` already uses. It reads one private table: `DRAFT: [JUDGING]`, `JUDGING: [CLOSED]`, `CLOSED: [JUDGING, RELEASED]`, `RELEASED: []`.
  - `nextStatuses(from)`: the allowed targets, in table order, for the buttons.
  - `isRubricEditable(status)`: true only for `DRAFT`.
- **Validation** (`src/server/validation/event-status-form.ts`, new): a Zod parser for the `to` field (`z.enum(EVENT_STATUSES)`) that fails with `invalid_request`, plus the `ChangeEventStatusState` type, `{ errors: { code, path }[] }`, with codes `invalid_request | transition_not_allowed | status_changed`. A `"use server"` file may export only async functions, so these can't live in the action file.
- **Action** `changeEventStatus(_prevState, formData)` in `src/server/actions/events.ts`, in CLAUDE.md's order:
  1. `requireEventRole(formData.get("eventId"), ["ORGANIZER"])` (it authenticates, validates the cuid, and 404s every failure).
  2. Parse `to`; on failure return `invalid_request`.
  3. Read the event's status; `notFound()` if it was deleted in between.
  4. `transitionStatus(current, to)`; on failure return its errors.
  5. `db.event.updateMany({ where: { id, status: current }, data: { status: to } })`. If `count` is 0, another request changed the status first: return `status_changed`.
  6. `redirect(`/events/${id}/manage`)`, so the page re-renders with the new status. `refresh()` and `revalidatePath` need a request scope and would throw in integration tests; `redirect` matches `createEvent`. #59 can reuse the action for its release button.
- **UI:** a small Client Component `src/app/events/[eventId]/manage/status-actions.tsx` with `useActionState(changeEventStatus, …)` and one form per target: hidden `eventId` and `to`, and a button labelled "Open judging", "Close judging", "Reopen judging", or "Release results". Release asks `window.confirm` first, because it can't be undone. Error codes map to messages, as in `create-event-form.tsx`. With no targets (`RELEASED`), it says results are released and the status is final. The page computes `nextStatuses(event.status)` and `isRubricEditable(event.status)` from the domain, so `getManageEvent`'s DTO and its test don't change. Outside `DRAFT`, the rubric section says "The rubric is locked because judging has started." Plain Tailwind; works at 375 px.

## Steps

TDD order: one acceptance criterion at a time. Every `[RED]` step stops for review before `[GREEN]`. The hooks don't reach this worktree (see the explore note), so after each Write or Edit run `npx prettier --write` on the file, and run the checks by hand. `TEST_DATABASE_URL=postgresql://postgres@127.0.0.1:55339/fair_n_square_test` for integration tests.

### Step 0: commit the explore note and this plan

Add a #41 row to `docs/plans/README.md`. Commit: `docs(plans): plan and explore note for #41`.

### Step 1: `[RED]` the transition rule (AC 1)

- `src/domain/event-status.ts` as a stub: the real `EVENT_STATUSES`, `transitionStatus` returning `{ ok: false, errors: [] }`, `nextStatuses` returning `[]`, so the tests fail on assertions rather than on an import.
- `src/domain/event-status.test.ts`:
  - `it.each` over all 16 `(from, to)` pairs from an explicit table: the 4 allowed pairs expect `{ ok: true, value: to }`; the 12 others expect exactly `[{ code: "transition_not_allowed", path: ["status"] }]`.
  - `nextStatuses` for each status: `[JUDGING]`, `[CLOSED]`, `[JUDGING, RELEASED]`, `[]`.
  - For every pair, `nextStatuses(from).includes(to) === transitionStatus(from, to).ok`.
- Expected: 4 + 12 transition cases and 3 `nextStatuses` cases fail. `nextStatuses(RELEASED)` and the agreement check pass against the stub; GREEN proves them by mutation.
- Commit: `test(events): [RED] status transitions, all 16 pairs (#41) [plan 1/7]`. Stop for review.

### Step 2: `[GREEN]` the transition rule

- Implement the table, `transitionStatus`, and `nextStatuses`. Tests unchanged.
- Prove the two tests that passed in RED: temporarily give `RELEASED` a target and watch both fail; temporarily make `transitionStatus` ignore the table for one pair and watch the agreement check fail. Revert, confirm `git diff` shows only the real change, and list the mutations in the commit body.
- Commit: `feat(events): [GREEN] status transition rule (#41) [plan 2/7]`

### Step 3: `[RED]` the rubric lock (AC 3)

- Stub `isRubricEditable` returning `false`. Test: `DRAFT` → true; `JUDGING`, `CLOSED`, `RELEASED` → false. Expected: the `DRAFT` case fails; the other three pass against the stub and are proven by mutation in GREEN (return `true`).
- Commit: `test(events): [RED] the rubric is editable only in DRAFT (#41) [plan 3/7]`. Stop for review.

### Step 4: `[GREEN]` the rubric lock

- `return status === "DRAFT"`. Commit: `feat(events): [GREEN] lock the rubric outside DRAFT (#41) [plan 4/7]`

### Step 5: `[RED]` organizer-only status changes (AC 2)

- `src/server/validation/event-status-form.ts` with the state type and parser; `changeEventStatus` as a stub that returns `prevState` and does nothing else.
- `tests/integration/event-status.test.ts`, reusing `createEvent`, `createMember`, `createTeam` (`tests/factories.ts`), `signInAs` (`clerk-stub.ts`), `testDb`, and the 404 and redirect digests from `manage-event.test.ts` and `create-event.test.ts`. Seed event A (organizer, judge, team member) and event B (its own organizer). Tests:
  - The organizer applies each allowed transition (`it.each`, 4 rows, the event created in `from`): the action redirects to `/events/<id>/manage`, and the stored status is `to`.
  - The organizer asks for a disallowed one (DRAFT → RELEASED, RELEASED → JUDGING): `{ errors: [{ code: "transition_not_allowed", path: ["status"] }] }`, status unchanged.
  - A bad `to` (`"ARCHIVED"`, and missing): `invalid_request`, status unchanged.
  - A judge, a team member, a signed-in non-member, and event B's organizer: the call rejects with the 404 digest, one `authz_denied` warning, status unchanged.
  - Signed out: rejects with `"test stub: signed out"`, status unchanged.
- Expected: every test fails on an assertion against the stub.
- Commit: `test(events): [RED] only organizers change an event's status (#41) [plan 5/7]`. Stop for review.

### Step 6: `[GREEN]` the action

- Implement `changeEventStatus` as in Design. Tests unchanged.
- The `status_changed` branch has no test: an integration test can't interleave two requests between the read and the write. The PR says so.
- Commit: `feat(events): [GREEN] organizers change an event's status (#41) [plan 6/7]`

### Step 7: manage page buttons, rubric note, and docs

- `status-actions.tsx` and the `page.tsx` changes from Design.
- README: the `/events/[eventId]/manage` route row and "Done so far" mention opening, closing, reopening, and releasing.
- Check by hand at 375 px and desktop width: in `DRAFT` only "Open judging" shows; in `JUDGING` "Close judging"; in `CLOSED` "Reopen judging" and "Release results" (with the confirm); in `RELEASED` no buttons; the rubric note appears outside `DRAFT`. The worktree has no `.env`, so this needs the user (or a `.env` the user puts in the worktree), using the seed's event or a new one.
- Commit: `feat(events): status buttons and rubric lock note on the manage page (#41) [plan 7/7]`

## Verification

- `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, and `npm run test:integration` all pass after each GREEN step and at the end; `npm run build` passes at the end.
- The new unit and integration tests fail against the stubs (RED output recorded in each RED commit message) and pass after GREEN.
- The manual UI check in Step 7.
- Then: export this session to `docs/sessions/2026-12-0X-ziqi-issue-41.md`, push, and open the PR with AI disclosure and a C.L.E.A.R. self-check for the reviewer (Yunhong reviews). Post the two decisions on #41 as a comment. The PR may conflict with #42 in `manage/page.tsx`; merge `main` in, never rebase.
