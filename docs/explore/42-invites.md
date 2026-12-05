# Explore: #42 Organizers add teams and invite links; people join at /join/[token]

2026-12-05 · Explore phase (read-only) · Issue #42 · Branch `feat/42-invites`, fast-forwarded to `main` at dc5d9bc, in the worktree `/private/tmp/fair-n-square-issue-42`. #41 has merged, so the manage page already has status actions.

## Summary

The schema already has everything #42 needs: `Team`, `Invite` (`tokenHash` unique, `expiresAt`, `revokedAt`), and the `CHECK` constraints that tie `teamId` to the `TEAM` role. No migration is needed. Nothing reads or writes teams or invites yet: no domain rules, actions, queries, routes, or factory. #42 adds the invite and join rules to `src/domain` (test-first), token generation and hashing in `src/server`, organizer-only actions and a page at `/events/[eventId]/manage/invites`, and the join page at `/join/[token]`. Joining is the third authorization exception: the joiner isn't a member yet, so the token is the authorization.

## What ran on `main` at dc5d9bc (in the worktree)

| Check                                       | Result                                                                       |
| ------------------------------------------- | ---------------------------------------------------------------------------- |
| `npm run typecheck`, `lint`, `format:check` | Pass                                                                         |
| `npm test`                                  | 8 files, 173 tests pass                                                      |
| `npm run test:integration`                  | 8 files, 67 tests pass, against the local test Postgres on `127.0.0.1:55339` |

`npm ci` and `npm run db:generate` were not re-run (the branch was fast-forwarded with no dependency or schema change). There is no `.env` in the worktree.

## Decisions already made (2026-12-05, from the user)

- **Team links:** the members of one team share one link, reusable until it expires or is revoked.
- **Judge links:** one per event, shared by every judge.
- **Role overlap in one event:** a team member can't also be a judge, and a judge can't join a team. Someone already on a team can't join another team. An organizer may also join as a judge or as a team member. Joining again with the same role does nothing.
- **Show once:** the database stores only the token's hash, so a link is shown only when it is created. Links expire after 14 days by default, as a named constant that can change.
- **Third authorization exception:** a joiner isn't a member, so they can't pass `requireEventRole`; the token is the authorization. Document it in `docs/claude/security.md` and `CLAUDE.md`. `CLAUDE.md` is shared, so tell Yunhong before merging.
- **Signed-out visitors:** Clerk's `auth.protect()` puts the current URL in `redirect_url`, so sign-in returns to `/join/[token]`. Confirm it with a test or a manual check.

## What exists

- **Schema** (`prisma/schema.prisma`, migration `20261203193138_add_judging_models`):
  - `Invite`: `eventId`, `role`, `teamId?` (composite FK to `Team(id, eventId)`, cascade), `tokenHash @unique`, `expiresAt`, `revokedAt?`, `createdAt`. The CHECK `Invite_teamId_only_for_team` requires `teamId` exactly when `role = 'TEAM'`. Nothing stops an `ORGANIZER` invite at the database level; the server must only create `JUDGE` and `TEAM` invites.
  - `Team`: `name` is unique per event (`@@unique([eventId, name])`), compared case-sensitively by Postgres.
  - `EventMember`: `@@unique([eventId, userId, role])`. This already makes "joining twice with the same role" a unique violation (P2002) and means a user can hold at most one `TEAM` row per event, so "already on a team can't join another" is backed by the database. It does not stop one user from holding both `JUDGE` and `TEAM`; that rule is server-side only.
- **Authorization:** `requireUser()` and `requireEventRole(eventId: unknown, roles)` in `src/server/auth.ts`. `requireEventRole` validates the cuid, logs `authz_denied` without the user ID, and calls `notFound()` for every failure.
- **Action and form patterns:** `src/server/actions/events.ts` (`createEvent`, `changeEventStatus`), parsers in `src/server/validation/` (Zod checks shape only and fails with `invalid_request`; the domain returns specific codes). Client forms use `useActionState` (`create-event-form.tsx`, `manage/status-actions.tsx`) and map codes to messages.
- **Domain style:** results are `{ ok: true, value } | { ok: false, errors: { code, path }[] }`; limits are named constants (`src/domain/rubric.ts`). `validateCriteria` compares names case-insensitively after trimming, which is the model for team names.
- **Pages:** the manage page (`src/app/events/[eventId]/manage/page.tsx`) has no links to sub-pages yet. `/events` lists every role per event via `listMyEvents` and `buildEventList`, so a new membership shows up there with no change.
- **Integration tests:** `tests/integration/event-status.test.ts` and `manage-event.test.ts` show the role-rejection pattern (event A with organizer, judge, team member; event B with its own organizer; expect the 404 digest and one `authz_denied` warning; a signed-out caller hits the stub's `"test stub: signed out"`). `redirect()` is read through its digest (`NEXT_REDIRECT;<type>;<url>;307;`). `tests/factories.ts` has `createTeam` and `createMember` but no invite factory.
- **Refreshing after an action:** `refresh()` from `next/cache` works only inside a Server Action request (`node_modules/next/dist/docs/01-app/03-api-reference/04-functions/refresh.md`), and #41 found it throws when an integration test calls the action directly. An action that must both return a value (the one-time link) and update the page can't `redirect()`. Calling `router.refresh()` in the client after a successful result keeps the action testable and keeps the client state that holds the link.
- **Security headers:** `Referrer-Policy: strict-origin-when-cross-origin` (`src/lib/security-headers.ts`), so the token in the path isn't sent as a referrer to other origins. CSP `form-action 'self'` allows Server Action forms.
- **Seed:** `prisma/seed.mts` creates no invites; #42 doesn't need to change it.

## Clerk: does sign-in come back to `/join/[token]`?

Read in the installed packages (`@clerk/nextjs` 7.10.4, `@clerk/backend` 3.31.1):

1. `auth.protect()` (`@clerk/nextjs/dist/esm/app-router/server/auth.js`) builds `createProtect` with `redirectToSignIn` from `auth()`.
2. In `createProtect` (`dist/esm/server/protect.js`), a signed-out **page** request calls `redirectToSignIn()`; a signed-out **Server Action** gets `unauthorized()` (401); anything else gets `notFound()`.
3. `redirectToSignIn` passes `returnBackUrl = clerkUrl.toString()`, the current request URL (`auth.js`, `createRedirectForRequest`).
4. `createRedirect` in `@clerk/backend` (`dist/chunk-G5S2S32E.mjs`, `buildUrl`) sets `redirect_url` to that URL on the sign-in URL (the hosted Account Portal, since no `SIGN_IN_URL` is set).

So a signed-out visitor to `/join/[token]` should land on Clerk sign-in with `redirect_url=<origin>/join/<token>`, as long as the page calls `requireUser()` before anything else. The integration stub replaces `auth.protect` entirely, so an integration test can't prove this. Options: a manual check against the dev server (open the link signed out, check the `redirect_url`, sign in with a test user, land back on the join page), or an E2E test once Playwright exists (#61). The dev server needs a `.env` the user places in the worktree, and signing in needs a test user a human creates.

Consequence: the token travels to Clerk's Account Portal in `redirect_url`. That is inherent in "sign in, then come back to the link".

## What the acceptance criteria need

| AC                                                                       | Change                                                                                                                                                                                                                                                                                                                                                                                                                              | How to check it                                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Organizer adds teams and gets a judge link and one link per team         | New page `/events/[eventId]/manage/invites`, linked from the manage page: a form to add a team by name (creates the team and its link), a button for the judge link, a "new link" button per team, and a list of invites with their state and a Revoke button. Actions in `src/server/actions/invites.ts` return the link once; the client shows it with a copy button and calls `router.refresh()`. Team-name rules in the domain. | Domain unit tests for the team-name rules (required, max length, duplicate ignoring case). Integration tests: the organizer adds a team and gets a working token; a duplicate name is rejected and saves nothing.                                 |
| Tokens are random (≥ 128 bits), hashed, expiring, revocable              | `src/server/invite-token.ts`: 32 bytes from `node:crypto` `randomBytes` as base64url (256 bits), stored as SHA-256 hex. A fast hash is enough because the token is high-entropy; lookup is by `tokenHash`. `INVITE_TTL_DAYS = 14` and the expiry and usability rules in `src/domain/invites.ts`, with `now` passed in. Revoke sets `revokedAt`, scoped by `eventId` so an organizer can't revoke another event's invite.            | Unit tests for token length, alphabet, and the hash. Domain tests for expiry (boundary at `expiresAt`) and revoked. Integration tests: only the hash is stored (the token appears in no column); revoking another event's invite changes nothing. |
| A signed-in user with a valid link joins and sees the event in `/events` | `/join/[token]` page: `requireUser()`, look up the invite by hash, show the event, the role, and the team name, and a Join button. `acceptInvite` Server Action re-checks everything, calls the domain's join rule with the user's memberships in that event, creates the `EventMember`, and redirects to `/events` (the judge and team pages don't exist yet).                                                                     | Domain tests for every overlap case. Integration tests: a judge and a team member join; `listMyEvents` then shows the role; each refused overlap saves nothing.                                                                                   |
| A signed-out visitor signs in first and comes back                       | The page calls `requireUser()` first, so `auth.protect()` redirects with `redirect_url` (see above).                                                                                                                                                                                                                                                                                                                                | Manual check against the dev server, recorded in the PR. Integration test: a signed-out caller is rejected by the stub and nothing is written.                                                                                                    |
| Unknown, expired, revoked: same error; joining twice: one membership     | One `invite_invalid` code for an unknown, expired, revoked, or malformed token, on the page and in the action. A rejected token is logged without the token, its hash, or the user ID. Joining again with the same role is a no-op that also redirects to `/events`; a P2002 from a concurrent double click is treated the same way.                                                                                                | Integration tests: the three bad tokens (plus a malformed one) give an identical result; joining twice leaves one row.                                                                                                                            |
| Only organizers create or revoke invites                                 | Every create and revoke action calls `requireEventRole(eventId, ["ORGANIZER"])` first, and the invites page query does too.                                                                                                                                                                                                                                                                                                         | Integration tests for each action and the page query: a judge, a team member, a non-member, an organizer of another event, and a signed-out caller are rejected, and nothing changes.                                                             |

## Docs to update

- `docs/claude/security.md` line 3: "two exceptions" becomes three, describing the join query and action (they call `requireUser()`, and the token's hash selects the one invite they may act on).
- `CLAUDE.md` lines 78 and 136 say "the two cases listed under Security". Shared file: tell Yunhong before merging.
- `README.md` lines 45, 176, and 179 list invites and `/join/[token]` as planned.
- `docs/plans/README.md`: a row for #42's plan.

## Risks and limits

- **Judge-and-team race.** A user who submits a judge link and a team link at the same moment could pass both checks, because the database only blocks the same role twice. Closing it needs a serializable transaction around the read and the insert. The chance is small (one person, two different links, the same instant).
- **Token in Clerk's `redirect_url` and in request logs.** Both are inherent in a link-based invite. The token is never logged by our code.
- **No `.env` in the worktree.** The manual sign-in check and the 375 px check need the user's Clerk keys and a test user.
- **Hooks.** This session started in the worktree, so `CLAUDE_PROJECT_DIR` is the worktree and the hooks cover it: the Prettier hook reformatted this note when it was written.
- **Shared files with parallel work.** `CLAUDE.md`, `docs/claude/security.md`, `README.md`, and the manage page may also change in Yunhong's branches; whichever PR merges second resolves the conflict.

## Open questions for the plan, and the answers

Answered by the user in plan mode on 2026-12-05. The plan is [`atomic-soaring-gizmo.md`](../plans/atomic-soaring-gizmo.md).

1. **New link for the same target.** Since a link can't be shown again, the organizer needs a way to get a new one. Does creating a new judge or team link revoke the previous active one? **Yes:** a new link replaces the old one, so each target has at most one active link.
2. **Statuses.** Can teams be added, and invites created or used, in every event status, or only before `CLOSED`? **Every status** in #42; a rule can be added to the domain later.
3. **Join confirmation.** Join on a button press, or as soon as the page opens? **On a button press:** the page only reads, and a Server Action writes.
4. **The judge-and-team race** (see Risks). **Accepted** and documented in the PR, not guarded with a serializable transaction.
5. **Team names.** Not asked; the plan's default follows criteria names: trimmed, required, at most 60 characters, duplicates compared ignoring case. Renaming and deleting teams stay out of scope (#47 asks who may rename).

## Results (2026-12-05, after steps 1–9)

All nine plan steps landed on `feat/42-invites`, one commit per step (RED and GREEN separate for steps 1, 2, 3, 5, and 6). After the step 5 RED, Ziqi asked Claude to make the remaining decisions itself without review stops; the choices it made are listed below and in the commit bodies.

| Check                                                                      | Result                                                                       |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `npm run typecheck`, `lint`, `format:check`                                | Pass                                                                         |
| `npm test`                                                                 | 12 files, 257 tests pass                                                     |
| `npm run test:integration`                                                 | 10 files, 136 tests pass (36 in `invites.test.ts`, 29 in `join.test.ts`)     |
| `npm run build` with placeholder DB URLs and a dummy Clerk publishable key | Compiles; `/events/[eventId]/manage/invites` and `/join/[token]` are dynamic |

Decisions made during implementation:

- A link is `/join/<token>`; the page shows it as an absolute URL built in the browser.
- `invite_not_found` has path `[]`. A missing name field returns `invalid_request` without `entered`, as `createEvent` does.
- Replacing a link revokes only the target's active link; an expired one keeps its expired state.
- A bad token is logged as `{ msg: "invite_rejected", reason }`, with reason `malformed`, `unknown`, `expired`, `revoked`, or `unsupported_role`. `unsupported_role` covers an `ORGANIZER` invite, which the app never creates; joining never grants that role (tested by inserting one directly).
- Expiry times on the invites page are formatted in UTC and labeled so, because the page renders on the server.
- Replace and Revoke ask for confirmation. The join page is `noindex`.

Not verified yet, because the worktree has no `.env` for Clerk:

- The Clerk round trip for a signed-out visitor (`redirect_url` back to `/join/<token>`), the invites page in a browser, and the join page at 375 px. The plan's Verification lists the manual steps.
- Not covered by automated tests: the P2002 paths (a team name added twice at once, a double click on Join) and the judge-and-team race (accepted).
