# Plan: #78 Test createEvent and listMyEvents, and stop reusing removed criterion row keys

Issue #78 · Branch `fix/78-create-event-tests` from `main` at 9df1128 · Explore note: `docs/explore/78-create-event-tests.md` (f1f0722).

## Context

A debug pass of `main` found every check green (typecheck, lint, format, 136 unit tests, 39 integration tests, build), but it found four problems:

- `createEvent` is the only write path, and no test checks it.
- `listMyEvents` skips `requireEventRole`, and no test checks that its `userId` filter keeps other users' events out.
- The create-event form reuses a removed row's key, so a stale error comes back on a new blank row.
- `cross-spawn` 7.0.6 has advisories that are fixed in 7.1.2.

This plan adds the missing integration tests, fixes the row-key bug test-first, and updates `cross-spawn`. Server code doesn't change. No dependency is added.

## Decisions (approved by the user before planning)

- Open #78 and do all three parts: the integration tests, the row-key fix, and `npm audit fix`.
- The server code already exists, so its tests can't fail first. Each new integration test is proven by a temporary mutation of the code it covers, made in the working tree and restored before the commit (`git diff --exit-code src/`). The commit body lists the mutations. There are no `[RED]`/`[GREEN]` labels for these tests (as in #39).
- The `effect` advisory (pinned by `@prisma/config` 7.10.1, the latest) stays. The PR explains why.

## Steps

### Step 1: `createEvent` integration tests

New file `tests/integration/create-event.test.ts`. Reuse `signInAs` (`tests/integration/clerk-stub.ts`), `testDb` (`tests/integration/test-db.ts`), and the real action from `@/server/actions/events`.

- A `form(fields)` helper builds a `FormData` with the form's real field names: `name`, `judgesPerTeam`, `scaleMin`, `scaleMax`, and repeated `criterionName` and `criterionWeight`.
- An `expectRedirectToManage(promise)` helper:
  - asserts a rejection whose `digest` matches `^NEXT_REDIRECT;[a-z]+;/events/([^/;]+)/manage;307;$`;
  - returns the event ID.
- Tests, one per acceptance criterion:
  1. **Valid form** (`"  Demo Day  "`, k = 2, scale 0–5, criteria `Pitch` 30, `Code` 50, `Design` 20). It redirects to the new event's manage page. The event is `DRAFT` with name `Demo Day` and the settings. The criteria come back in entered order with positions 0–2. The only member is the caller as `ORGANIZER` with no team. Exactly one event exists.
  2. **Blank settings.** The event is stored with 3, 1, and 10.
  3. **Weights sum to 90.** The action resolves to `{ errors: [{ code: "weights_sum_not_100", path: ["criteria"] }], entered }`, where `entered` holds the raw strings. `Event`, `Criterion`, and `EventMember` counts are 0.
  4. **More names than weights.** The action resolves to `{ errors: [{ code: "invalid_request", path: [] }] }` with no `entered`. Counts are 0.
  5. **Signed out.** The call rejects with `"test stub: signed out"`. Counts are 0.
- Mutations to show (each one fails its test):
  - Drop `members: { create: … }` from the action → test 1 fails.
  - Set `DEFAULT_SCALE_MAX` to 9 → test 2 fails.
  - Delete the `!draft.ok` early return → test 3 fails.
  - Delete the `!form.ok` early return → test 4 fails.
  - Replace `await requireUser()` with a fixed user ID → test 5 fails.
- Commit: `test(events): cover createEvent against Postgres (#78) [plan 1/4]`

### Step 2: `listMyEvents` integration tests

New file `tests/integration/list-my-events.test.ts`. Reuse the factories `createEvent`, `createMember`, and `createTeam` (`tests/factories.ts`). Set `createdAt` with `testDb.event.update`, so the order doesn't depend on insert timing.

- Seed:
  - Events A, B, and C, created at fixed times, oldest A.
  - The user is `ORGANIZER` and `JUDGE` in A, and `TEAM` in C (with a team).
  - Other users hold roles in A, B, and C, including an organizer of B.
- Tests:
  1. **The user's list.** It equals `[C (TEAM, canManage false), A (ORGANIZER + JUDGE, canManage true)]`, exactly, with B absent.
  2. **A user with no memberships.** The list is `[]` while A, B, and C exist.
  3. **Signed out.** The call rejects with `"test stub: signed out"`.
- Mutations to show:
  - Drop `where: { userId }` → tests 1 and 2 fail.
  - Replace `await requireUser()` with an unset user ID → test 3 fails (and Prisma's `undefined` filter returns every row).
- Commit: `test(events): cover listMyEvents against Postgres (#78) [plan 2/4]`

### Step 3: criterion row keys (REFACTOR → RED → GREEN)

New `src/app/events/new/criterion-rows.ts`, with no imports, and its test `criterion-rows.test.ts` next to it. `npm test` picks it up through `src/**/*.test.ts`.

1. **`[REFACTOR]`:**
   - Move `type Row` there as `CriterionRow`, plus `addBlankRow(rows)` with today's logic (key = largest row key + 1, or 0).
   - The form calls `setRows((current) => addBlankRow(current))`.
   - Add characterization tests: it appends a blank row with the next key; the first key is 0; the existing rows are kept in order.
   - Show they can fail with a quick mutation (e.g. `+ 2`), then restore.
   - Commit: `refactor(events): [REFACTOR] move adding a criterion row into a pure function (#78) [plan 3/4]`
2. **`[RED]`:**
   - Add the `submittedKeys: readonly number[]` parameter as a stub that is still ignored, with a comment marking it as the RED stub. Pass `submittedKeys` from the form, and update the earlier tests' calls to pass `[]`.
   - New test: rows with keys `[0, 1]` and submitted keys `[0, 1, 2]` (row 2 was removed) give a new key that is in neither list.
   - Run it; it must fail on its assertion. Format the test file with `npx prettier --write` first.
   - Commit: `test(events): [RED] a new criterion row never reuses a submitted row's key (#78) [plan 3/4]`
3. **`[GREEN]`:**
   - The key becomes one more than the largest of the row keys and the submitted keys. Tests aren't edited.
   - Commit: `fix(events): [GREEN] a new criterion row never reuses a submitted row's key (#78) [plan 3/4]`

### Step 4: `cross-spawn` advisory

- Run `npm audit fix` (not `--force`). `git diff --stat` must show only `package-lock.json`, with `cross-spawn` 7.0.6 → 7.1.2.
- Rerun lint, typecheck, unit tests, and integration tests. `npm audit` must list only `effect`, `@prisma/config`, and `prisma`.
- Commit: `chore(deps): update cross-spawn to 7.1.2 for its advisories (#78) [plan 4/4]`

### Wrap-up

- Add a #78 row to `docs/plans/README.md` that links this plan and the explore note. Commit it together with this plan file: `docs(plans): plan for #78`.
- Ask before pushing and opening the PR. The PR description needs the AI disclosure and a C.L.E.A.R. review from someone other than the writer, plus a human sign-off.

## Verification

- After every step: `npm run typecheck`, `npm run lint`, `npm run format:check`, and `npm test`.
- Integration tests run against a throwaway Postgres 15 in the session scratchpad: `initdb`, then `pg_ctl … -o "-p 54329 -c unix_socket_directories=''"`, with `TEST_DATABASE_URL=postgresql://postgres@localhost:54329/fair_n_square_test npm run test:integration`. It is stopped at the end.
- Each mutation run records which test failed and its assertion message. `git diff --exit-code src/` confirms the source was restored before each commit.
- The row-key fix isn't checked in a browser: `npm run dev` was denied in this session. The PR says so, and a human checks it at 375 px. The steps are: submit 3 rows with a bad last weight, remove that row, and add a row; the new row shows no error.
