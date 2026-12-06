# Plan: #42 Organizers add teams and invite links; people join at /join/[token]

Issue #42 · Branch `feat/42-invites` (worktree `/private/tmp/fair-n-square-issue-42`, at `main` dc5d9bc) · Explore note: `docs/explore/42-invites.md`

## Context

Organizers can create an event and change its status, but nobody else can get into it: there is no way to add teams or invite judges and team members. #42 closes that gap (the "join with an invite link" half of US2, and how judges join). The schema from #38 already has `Team` and `Invite` (`tokenHash` unique, `expiresAt`, `revokedAt`, CHECK on `teamId`), so no migration is needed. The outcome: an organizer adds teams and gets a judge link and one link per team on `/events/[eventId]/manage/invites`; anyone signed in who opens a valid link at `/join/[token]` joins with that role and sees the event in `/events`.

## Decisions

From the user on 2026-12-05, before plan mode:

- One team link shared by the team's members, and one judge link per event shared by every judge. Each is reusable until it expires or is revoked.
- Role overlap in one event: a team member can't also be a judge, a judge can't join a team, and someone on a team can't join another team. An organizer may also join as a judge or a team member. Joining again with the same role does nothing.
- The database stores only the token's hash, so a link is shown once, when it is created. Links expire after `INVITE_TTL_DAYS = 14`.
- Joining is the third authorization exception (the token is the authorization). Document it in `docs/claude/security.md` and `CLAUDE.md`, and tell Yunhong before merging.
- A signed-out visitor goes to Clerk sign-in and comes back to `/join/[token]` through `redirect_url`. Confirm it with a check.

From plan mode (all the recommended options):

1. **A new link replaces the old one.** Creating a judge link, or a new link for a team, revokes that target's active link in the same write, so each target has at most one active link.
2. **No status restrictions in #42.** Teams can be added, and links created and used, in any status. A rule can be added to the domain later.
3. **Join on a button press.** `/join/[token]` only reads; the Join button calls a Server Action. GET never writes.
4. **The judge-and-team race is accepted.** If one user submits a judge link and a team link at the same instant, both checks can pass. This is documented in the explore note and the PR, not guarded.

Defaults I chose: team names are trimmed, required, at most `MAX_TEAM_NAME_LENGTH = 60` characters, and compared ignoring case, the same way criteria names are. After joining, the user goes to `/events`, because the judge and team pages don't exist yet (#57, #47, #60). Renaming and deleting teams stay out of scope.

## Design

### Domain: `src/domain/invites.ts` (strict TDD)

- `INVITE_TTL_DAYS = 14`, `MAX_TEAM_NAME_LENGTH = 60`.
- `inviteExpiresAt(now: Date): Date`: `now` plus 14 × 24 h.
- `inviteState({ expiresAt, revokedAt }, now)` returns `"active" | "expired" | "revoked"`. Revoked takes precedence. The invite is expired when `now >= expiresAt`.
- `decideJoin(memberships, invite)`: `memberships` are the user's `{ role, teamId }` rows in the invite's event, and `invite` is `{ role: "JUDGE" } | { role: "TEAM"; teamId }`. It returns `{ ok: true, value: "join" | "already_member" }` or `{ ok: false, errors: [{ code, path: [] }] }`, with the codes `team_member_cannot_judge`, `judge_cannot_join_team`, and `already_on_another_team`. ORGANIZER never blocks.
- `validateTeamName(name, existingNames)` returns the trimmed name, or the codes `team_name_required`, `team_name_too_long`, and `team_name_duplicate`. It follows `validateCriteria` in `src/domain/rubric.ts`.

### Server

- **`src/server/invite-token.ts`** (`node:crypto` only). `INVITE_TOKEN_BYTES = 32`. `generateInviteToken()` returns `{ token, tokenHash }`: the token is 43 base64url characters (256 bits), and the hash is its SHA-256 in hex. Also `hashInviteToken(token)` and `INVITE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/`.
- **`src/server/validation/invite-forms.ts`**: Zod parsers that check shape and size only and fail with `invalid_request`:
  - `parseAddTeamForm`: `name`.
  - `parseCreateInviteForm`: `role` is `JUDGE | TEAM`, plus a cuid `teamId` exactly when the role is `TEAM`.
  - `parseRevokeInviteForm`: a cuid `inviteId`.
  - `parseInviteToken`: matches `INVITE_TOKEN_PATTERN`.

  The file also holds the state types the forms use: `{ errors, entered?, link?: { joinPath } }`.
- **`src/server/invite-lookup.ts`** (internal; every caller must authenticate first). `findJoinableInvite(token: unknown, now)` parses the token, looks it up by `tokenHash`, and checks `inviteState`. It returns the invite with its event name and team name, or `null` for a malformed, unknown, expired, or revoked token. A rejection is logged as `{ msg: "invite_rejected", reason }`, never with the token, its hash, or the user ID.
- **`src/server/actions/invites.ts`** (`"use server"`). The first three actions are organizer-only: each one calls `requireEventRole(formData.get("eventId"), ["ORGANIZER"])` first.
  - `addTeam`: validates the name against the event's existing team names, then creates the team and its TEAM invite in one write. Returns `link.joinPath` once. A P2002 on the name maps to `team_name_duplicate`.
  - `createInvite`: for `TEAM`, it checks that the team belongs to the event (otherwise `invalid_request`). In one transaction it revokes the target's active invite (`revokedAt: null`, `expiresAt > now`) and creates the new one. Returns `link.joinPath`.
  - `revokeInvite`: `updateMany({ where: { id, eventId, revokedAt: null } })`. A count of 0 returns `invite_not_found`, and another event's invite is never touched.
  - `acceptInvite`, the third exception: `requireUser()`, then `findJoinableInvite`. If it returns `null`, the result is `invite_invalid`. Then it reads the user's memberships in that event, calls `decideJoin`, and creates the `EventMember`. On `already_member`, or a P2002 from a double click, it writes nothing more. Every success ends with `redirect("/events")`.
- **`src/server/queries/invites.ts`**:
  - `getInvitesPage(eventId)`, organizer-only. Returns the event name, the judge link's status, and for each team its `{ id, name, link }`, where `link` is `{ inviteId, state, expiresAt }` from the newest invite, or null. The DTO never includes `tokenHash`.
  - `getInvitePreview(token)`, the third exception: `requireUser()` first, so a signed-out page request redirects with `redirect_url`. Returns `{ ok: false, error: "invite_invalid" }`, or the event name, the role, the team name, and the `decideJoin` result, so the page can show "already a member" or the overlap message instead of the button.

### UI (plain Tailwind; mobile-first)

- **`src/app/events/[eventId]/manage/invites/page.tsx`** (Server Component) with client components:
  - Judges section: the link's status (active until a date, expired, revoked, or none), a Create or Replace button, and Revoke.
  - Teams section: an add-team form, and one row per team with its link status, "New link", and "Revoke".
  - A new link appears once in a read-only field with a Copy button and "Copy this link now. It won't be shown again." The client builds the absolute URL from `window.location.origin` plus `joinPath`, and calls `router.refresh()` after each success, so the actions stay testable without `refresh()` from `next/cache` (explore note).
  - Error codes map to messages, as in `status-actions.tsx`.
- **The manage page** gets a "Teams and invites" link.
- **`src/app/join/[token]/page.tsx`** with a `JoinForm` client component (`useActionState`, hidden `token`). It shows one of: the invalid-link message (the same for every bad token), the overlap message, "You're already a … in X" with a link to `/events`, or "Join X as a judge" or "as a member of team Y" with a Join button. It must work at 375 px.

### Docs

- **`docs/claude/security.md`**: three exceptions. The join query and action call only `requireUser()`; the token's hash selects the one invite they may act on, and they act only on that invite's event, role, and team.
- **`CLAUDE.md`** lines 78 and 136: "two cases" becomes "three cases".
- **`docs/claude/domain-rules.md`**: an "Invites and joining" rule (TTL, one active link per target, the role-overlap rules, the same error for every bad token).
- **`README.md`** lines 45, 176, and 179: mark them done. **`docs/plans/README.md`**: a row for this plan. **The explore note**: record the plan-mode decisions.
- **A message for Yunhong**, drafted for Ziqi to send, about the shared `CLAUDE.md`, `security.md`, and `domain-rules.md` changes.

## Steps (one commit each; Conventional Commits with `(#42)`)

0. `docs(invites)`: the explore note (with the decisions), this plan, and the `docs/plans/README.md` row.
1. Domain `inviteExpiresAt` and `inviteState`. **[RED]** `src/domain/invites.test.ts`: expiry is exactly 14 days later; active, expired (including `now === expiresAt`), and revoked (including revoked and expired). Stop for review. **[GREEN]**.
2. Domain `decideJoin`. **[RED]** an exhaustive table: every allowed membership set ({ORGANIZER?, JUDGE?, none, same team, other team}) × {judge invite, team invite}. Stop for review. **[GREEN]**.
3. Domain `validateTeamName`. **[RED]** blank, whitespace only, 60 and 61 characters, a duplicate ignoring case and surrounding spaces, trimming. Stop for review. **[GREEN]**.
4. `feat(invites)`: the token module and the form parsers, with unit tests (`invite-token.test.ts`: length, alphabet, two tokens differ, a known SHA-256 vector; `invite-forms.test.ts`: valid and invalid payloads).
5. Organizer actions and query. **[RED]** `tests/integration/invites.test.ts`, run against stubs that return the initial state, plus a `createInvite` factory in `tests/factories.ts` (uses `hashInviteToken`). The tests cover:
   - `addTeam` creates the team and one active TEAM invite whose `tokenHash` is the hash of the returned token, and the token is stored in no column.
   - `expiresAt` is 14 days out, within the time the call took.
   - A duplicate name (differently cased) or a blank name saves nothing.
   - `createInvite` for JUDGE revokes the old judge link and creates a new one; for a team in another event it returns `invalid_request` and writes nothing.
   - `revokeInvite` sets `revokedAt` and leaves another event's invite alone.
   - `getInvitesPage` returns no hash.
   - For each of the four (`it.each`): a judge, a team member, a non-member, and an organizer of another event get the 404 and one `authz_denied`, with nothing changed; a signed-out caller hits the stub error.

   Stop for review. **[GREEN]**.
6. Join query and action. **[RED]** `tests/integration/join.test.ts`:
   - A non-member joins with the judge link, and with a team link (`teamId` set). `listMyEvents` then shows the role, and the action redirects to `/events`.
   - An organizer joins as a judge.
   - Unknown, expired, revoked, and malformed tokens give an identical result from both `getInvitePreview` and `acceptInvite`, write nothing, and log no token.
   - Joining twice leaves one row.
   - The three overlap refusals write nothing.
   - A signed-out caller is rejected and nothing is written.

   Stop for review. **[GREEN]**.
7. `feat(invites)`: the invites page, its client components, and the link from the manage page.
8. `feat(invites)`: the `/join/[token]` page and `JoinForm`.
9. `docs(invites)`: `security.md`, `CLAUDE.md`, `domain-rules.md`, `README.md`, and the explore note's results. Then draft the message to Yunhong.

The session runs in bypass permissions mode, so commits won't prompt. I commit each step, and stop at every RED for review. No push or PR until asked.

## Reused code

- `requireUser`, `requireEventRole`: `src/server/auth.ts`
- The action shape, error states, and `redirect` to the manage page: `src/server/actions/events.ts`
- Zod parsers that fail with `invalid_request`: `src/server/validation/event-status-form.ts`, `create-event-form.ts`
- Case-insensitive name checks: `validateCriteria` in `src/domain/rubric.ts`
- `useActionState` forms with code-to-message maps: `src/app/events/[eventId]/manage/status-actions.tsx`, `src/app/events/new/create-event-form.tsx`
- `ROLE_LABELS`, `STATUS_LABELS`: `src/app/events/event-labels.ts`
- Role-rejection tests (`NOT_FOUND` digest, `authz_denied` spy, the redirect digest): `tests/integration/event-status.test.ts`
- `createEvent`, `createTeam`, `createMember`: `tests/factories.ts`
- `listMyEvents` (to prove the event appears in `/events`): `src/server/queries/events.ts`

## Verification

- After every step: `npm run typecheck`, `npm run lint`, `npm test`, and from step 5 on, `TEST_DATABASE_URL=postgresql://postgres@127.0.0.1:55339/fair_n_square_test npm run test:integration`. `npm run format:check` before the PR.
- Manual check in the dev server (needs a `.env` from the user in the worktree, and a Clerk test user a human creates). Record it in the PR, with the Playwright MCP if available:
  1. As the organizer, add a team, create the judge link, and copy both links.
  2. In a signed-out window, open the team link and confirm that the sign-in URL carries `redirect_url=<origin>/join/<token>`. Sign in as the test user, land back on the join page, press Join, and check that `/events` shows the event with the Team role.
  3. Open the judge link as the same user and see the overlap message.
  4. Revoke the team link, open it again, and see the invalid-link message.
  5. Check the join page at 375 px.
- Not covered by automated tests: the Clerk redirect (the stub replaces `auth.protect`), the judge-and-team race, and the P2002 path for a double click. The PR says so.
- At the end of the session (and before any `/compact`): Ziqi exports the session to `docs/sessions/2026-12-05-ziqi-42-invites.md`, as the issue asks for evidence of parallel development.
