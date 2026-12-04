# Explore: #78 Test createEvent and listMyEvents, and stop reusing removed criterion row keys

2026-12-03 · Explore phase (read-only) · Issue #78 · Branch `fix/78-create-event-tests` from `main` at 9df1128

## Summary

A debug pass of `main` found no failing check, but it found two untested server functions, one UI bug, and one fixable advisory. `createEvent` and `listMyEvents` work today, but no test would catch a regression: a lost organizer membership, a write after a failed validation, or a dropped `userId` filter that would show users each other's events. The create-event form reuses a removed row's key when a row is added, so a stale error comes back on a blank row. `cross-spawn` 7.0.6 has advisories fixed in 7.1.2. The server code already exists, so the new integration tests are proven by temporary mutations, as in #39. The row-key fix gets a real `[RED]` → `[GREEN]` pair after its logic moves into a pure function.

## What ran on `main` at 9df1128

| Check                                                | Result                                                                                                                                                                                    |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run typecheck`                                  | Failed at first: `Cannot find module '@prisma/adapter-pg'` in `tests/integration/admin-db.ts` and `test-db.ts`. The local `node_modules` predated #39. `npm ci` fixed it; not a repo bug. |
| `npm run lint`, `npm run format:check`               | Pass                                                                                                                                                                                      |
| `npm test`                                           | 6 files, 136 tests pass                                                                                                                                                                   |
| `npm run test:integration`                           | 4 files, 39 tests pass, against a throwaway Postgres 15.16 started in the session scratchpad (TCP only, port 54329) and stopped afterwards                                                |
| `npm run build`                                      | Pass; all five routes are dynamic                                                                                                                                                         |
| `npm audit`                                          | 4 advisories (1 critical, 3 high), all in dev dependencies; see below                                                                                                                     |
| `npm run dev` with signed-out requests to each route | Not run: the command was denied in this session                                                                                                                                           |

## What exists

- `src/server/actions/events.ts`: `createEvent(_prevState, formData)` calls `requireUser()`, then `parseCreateEventForm` (returns `{ errors: [{ code: "invalid_request", path: [] }] }` on a bad payload), then `validateEventDraft` (returns `{ errors, entered }`), then one nested `db.event.create` with the criteria and an `ORGANIZER` membership, then `redirect(`/events/${id}/manage`)`.
- `src/server/queries/events.ts`: `listMyEvents()` calls `requireUser()`, reads `db.eventMember.findMany({ where: { userId }, select: { role, event: { id, name, status, createdAt } } })`, and returns `buildEventList(memberships)`. If `requireUser()` were dropped, `userId` would be `undefined`, and Prisma treats `where: { userId: undefined }` as no filter, so every membership would come back.
- `tests/integration/`: `manage-event.test.ts` covers `getManageEvent` only. Nothing imports `@/server/actions/events` or `listMyEvents`. The setup mocks `@/server/db` with the test client and `@clerk/nextjs/server` with `clerk-stub.ts`, whose `protect()` throws `"test stub: signed out"` when nobody is signed in.
- `tests/factories.ts`: `createEvent` takes no `createdAt`, so a test that needs a fixed order sets it with `testDb.event.update`.
- Next 16.4.6 `redirect()` (`node_modules/next/dist/client/components/redirect.js`): throws an `Error` whose `digest` is `NEXT_REDIRECT;<type>;<url>;307;`, with `type` `replace` outside a Server Action request. A test can read the event ID from the digest with the real function.
- `src/app/events/new/create-event-form.tsx`:
  - `addRow` (lines 153–158) computes `max(row.key) + 1` over the rows on screen only.
  - Row errors are matched through `submittedKeys` (line 83), the keys of the rows of the last submit. After a failed submit with keys `[0, 1, 2]`, removing key 2 and adding a row gives the new row key 2. `rowErrors(2, …)` and the summary (lines 129–138) then show the removed row's error on the blank row, as "Criterion 3: …".
  - Nothing in the component is unit-tested: there is no React Testing Library, and Vitest runs in `node`.
- `npm audit`:
  - `cross-spawn` 7.0.6 (GHSA-ghv9-86vm-4v8m, GHSA-m6qr-m48x-3xhh; Windows only), via `eslint` and `prisma` → `@prisma/dev` → `foreground-child`. `npm audit fix --dry-run`: "change cross-spawn 7.0.6 => 7.1.2", nothing else.
  - `effect` 3.20.0 (GHSA-7589-6fvf-x4pw), pinned exactly by `@prisma/config` 7.10.1, which is also the latest `@prisma/config`. Audit's only fix is `--force` down to `prisma@6.12.0`, a breaking change. Out of scope.

**Checked and correct:** weighted score, z-scores (zero spread by `max === min`), team scores, ranking with the 1e-9 tolerance, and rubric defaults match `docs/claude/domain-rules.md`. `requireEventRole` validates the cuid and gives one 404 for every failure. Both `CHECK` constraints are in the migration. The Zod parser rejects files, mismatched rows, and oversized fields.

## What the acceptance criteria need

| AC               | Change                                                                                                                                                                                                                      | How to check it                                                                                                                                               |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| createEvent (5)  | `tests/integration/create-event.test.ts`: build a `FormData` like the form's, call the real action, read the redirect digest, and read back the event, criteria, and members with `testDb`. Count rows for "nothing saved". | Run it, then mutate the action one way per test (drop the membership, change a default, skip each early return, skip `requireUser`) and watch that test fail. |
| listMyEvents (3) | `tests/integration/list-my-events.test.ts`: three events with fixed `createdAt`, the user in two of them (one with two roles), other users in all three, plus a user with no memberships.                                   | Run it, then mutate the query (drop the `userId` filter; skip `requireUser`) and watch the tests fail.                                                        |
| Row keys (1)     | New `src/app/events/new/criterion-rows.ts` with a pure `addBlankRow(rows, submittedKeys)` and its test. First a `[REFACTOR]` that moves today's logic there unchanged, then `[RED]`, then `[GREEN]`.                        | `npm test`; the RED test fails on its assertion before the fix.                                                                                               |
| Dependencies (1) | `npm audit fix` (lockfile only).                                                                                                                                                                                            | `npm audit` lists no `cross-spawn`; `git diff --stat` shows only `package-lock.json`; all checks still pass.                                                  |

## Decisions (from the session)

The user approved opening #78 and doing all three parts: the integration tests, the row-key fix, and the `cross-spawn` update. No new dependency is added. Server code doesn't change.
