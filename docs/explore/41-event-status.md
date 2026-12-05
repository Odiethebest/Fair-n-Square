# Explore: #41 Open, close, reopen, and release an event

2026-12-04 · Explore phase (read-only) · Issue #41 · Branch `feat/41-event-status` from `main` at 7e877de, in the worktree `/private/tmp/fair-n-square-issue-41`. #42 is built at the same time in a second worktree and session.

## Summary

Events are created in `DRAFT` and nothing moves them out of it: the only writes are `createEvent` and the demo seed, which inserts its event already in `JUDGING`. #41 adds the status rule to `src/domain` (test-first, all 16 pairs), one organizer-only Server Action that applies it, and buttons on the manage page. The rubric has no edit path yet, so its lock becomes a domain predicate plus a note on the manage page. #57 (locking), #59 (release), and #60 (visibility) all read the status this issue writes.

## What ran on `main` at 7e877de (in the worktree)

| Check                                       | Result                                                                       |
| ------------------------------------------- | ---------------------------------------------------------------------------- |
| `npm ci`, then `npm run db:generate`        | Pass. The worktree is in `/private/tmp`, outside iCloud, so no " 2" copies.  |
| `npm run typecheck`, `lint`, `format:check` | Pass                                                                         |
| `npm test`                                  | 7 files, 147 tests pass                                                      |
| `npm run test:integration`                  | 7 files, 54 tests pass, against the local test Postgres on `127.0.0.1:55339` |

## What exists

- **Status type:** `EventStatus = "DRAFT" | "JUDGING" | "CLOSED" | "RELEASED"` in `src/domain/rubric.ts`, which also has `validateEventDraft` (it always returns `status: "DRAFT"`). The Prisma enum matches, and the column defaults to `DRAFT`.
- **Domain result shape:** `validateEventDraft` returns `{ ok: true, value } | { ok: false, errors: { code, path }[] }`, as `docs/claude/coding-conventions.md` asks.
- **Authorization:** `requireEventRole(eventId: unknown, roles)` in `src/server/auth.ts` validates the cuid, checks the membership, logs a denial as `authz_denied`, and calls `notFound()` for every failure.
- **The only action:** `createEvent(_prevState, formData)` in `src/server/actions/events.ts`. It returns `{ errors, entered }` on a validation failure and ends with `redirect(`/events/${id}/manage`)` on success. Zod parsers live in `src/server/validation/`.
- **The manage page:** `src/app/events/[eventId]/manage/page.tsx` is a Server Component. It calls `getManageEvent(eventId)` (organizer only) and shows the status label, k, the scale, and the rubric table. It has no actions or links yet. `STATUS_LABELS` is in `src/app/events/event-labels.ts`.
- **App code already imports domain values:** `create-event-form.tsx` imports constants from `@/domain/rubric`, so the page may call a pure domain function without breaking the `app → server → domain` direction.
- **Integration tests:** `tests/integration/manage-event.test.ts` shows the pattern for role tests: seed event A (organizer, judge, team member) and event B (its own organizer), then expect `{ digest: "NEXT_HTTP_ERROR_FALLBACK;404" }` and one `authz_denied` warning for each rejected caller. `create-event.test.ts` reads `redirect()`'s digest (`NEXT_REDIRECT;<type>;<url>;307;`). The factory `createEvent` takes a `status` override.
- **Refreshing the page after an action:** `refresh()` from `next/cache` "can only be called from within Server Actions" and throws elsewhere (`node_modules/next/dist/docs/01-app/03-api-reference/04-functions/refresh.md`); `revalidatePath` also needs a request scope. An integration test calls the action outside a request, so a `redirect()` back to the manage page (as `createEvent` does) is the testable way to show the new status.
- **Seed:** `prisma/seed.mts` creates the demo event in `JUDGING` with assignments, so #57 can work before #41 or #43 lands.

## Who reads the status next

- #57: judges may create or change a submission only in `JUDGING`.
- #59: "In `CLOSED`, a 'Release results' action moves the event to `RELEASED`, using #41's transition." So #41's action must be reusable from the results page.
- #60: teams see results only after `RELEASED`.
- #43 asks in which statuses assignment may run. #41 doesn't answer that (see Decisions).

## What the acceptance criteria need

| AC                              | Change                                                                                                                                                                                                                                                                                                                                                                                                                      | How to check it                                                                                                                                                                                                                                                        |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Domain transitions (16 pairs)   | New `src/domain/event-status.ts`: a function that takes `from` and `to` and returns `{ ok: true, value: to }` for DRAFT → JUDGING, JUDGING → CLOSED, CLOSED → JUDGING, CLOSED → RELEASED, and `{ ok: false, errors: [{ code, path }] }` for the other 12. A second export lists the allowed targets of a status, for the buttons.                                                                                           | `src/domain/event-status.test.ts`, written first: a table of all 16 pairs, and a check that the list of targets agrees with the function for every pair.                                                                                                               |
| Organizer-only actions          | New Server Action in `src/server/actions/events.ts`: authenticate and authorize with `requireEventRole(eventId, ["ORGANIZER"])`, parse the target status with Zod, read the current status, call the domain, write with a conditional `updateMany` (`where: { id, status: from }`) so two organizers can't both apply a stale change, then redirect to the manage page. Buttons on the manage page, one per allowed target. | `tests/integration/event-status.test.ts`, written first against a stub: each allowed transition, a disallowed one, a bad payload, and a judge, a team member, a non-member, an organizer of another event, and a signed-out caller, each leaving the status unchanged. |
| Rubric editable only in `DRAFT` | A domain predicate, true only for `DRAFT`, that every future rubric write must call. The manage page says the rubric is locked outside `DRAFT`.                                                                                                                                                                                                                                                                             | Unit test over the 4 statuses, written first.                                                                                                                                                                                                                          |

## Risks and limits

- **No race test.** The conditional `updateMany` guards against a concurrent change, but an integration test can't interleave two requests at the right moment. The PR says so.
- **Hooks don't cover this worktree.** The hooks resolve paths against `CLAUDE_PROJECT_DIR`, the main checkout, so files in `/private/tmp/fair-n-square-issue-41` are outside the project root: the Prettier hook doesn't format them, the evidence hook doesn't guard them, and the Stop hook runs tests in the main checkout. In this session, run Prettier and the tests by hand, and never edit a committed plan.
- **Parallel work with #42.** #42 will add a link to `manage/invites` on the same manage page. Expect a small merge conflict in `page.tsx`; whichever PR merges second merges `main` in and resolves it.
- **No `.env` in the worktree.** The dev server needs Clerk and database settings. The visual check of the manage page needs the user, or a `.env` the user places in the worktree.

## Decisions (from the session)

- **Opening judging has no preconditions in #41.** It implements only the four transitions. A rule such as "every team has k judges before judging opens" belongs to #43, which can add it to the domain function.
- **Rubric lock:** add the domain predicate, test-first, and the note on the manage page. No rubric edit form in #41.
- **This session builds #41; a second session builds #42** in its own worktree, and both sessions are exported.
