# Plan: #16 List the events I belong to at /events

2026-12-02 · Plan phase · Issue #16 · Branch `feat/16-events-list` · Explore note: `docs/explore/16-events-list.md` (commit 9b003a0)

Review attribution: Codex is operating this run on the user's instruction. STOP replies and permission selections are Codex's reviews, not human review.

## Answers to the open questions (Codex, at the Explore STOP)

1. **Order (AC1):** `Event.createdAt` descending. A stable event-ID tiebreaker is fine.
2. **Authorization (AC4):** approved: `requireUser()` plus a mandatory filter on the server-derived `userId`. Document the narrow exception in CLAUDE.md wherever the one-event rule would conflict. The manage page's authorization (`getManageEvent` → `requireEventRole(eventId, ["ORGANIZER"])`) stays as it is.
3. **Grouping:** a pure domain function, built test-first.
4. **Browser data:** two test users and multi-role fixtures aren't confirmed. At Step 6, check the existing Playwright session and whatever safe test data is there, and record any fixture-dependent gaps. No database write access is assumed, and no account details go into evidence.

## Context

CLAUDE.md lists `/events` ("events I belong to, in any role"), but `src/app/events/page.tsx` doesn't exist, so the route is a 404 and the only way back to an event after creating it is its URL. The goal is a signed-in list of the user's events, newest first, with name, status, and roles, where organizer events link to the existing manage page.

## Design

- **Domain** (`src/domain/event-list.ts`, new):

  ```ts
  export type EventListMembership = {
    role: EventRole;
    event: { id: string; name: string; status: EventStatus; createdAt: Date };
  };
  export type EventListEntry = {
    id: string;
    name: string;
    status: EventStatus;
    roles: EventRole[]; // deduplicated, in the order ORGANIZER, JUDGE, TEAM
    canManage: boolean; // added in Step 2
  };
  export function buildEventList(
    memberships: readonly EventListMembership[],
  ): EventListEntry[];
  ```

  Types come from `src/domain/event-access.ts` (`EventRole`, `hasEventRole`) and `src/domain/rubric.ts` (`EventStatus`). Sort: `createdAt` descending, then event ID ascending by code-unit comparison (not `localeCompare`, which depends on locale). No `Date.now()`; the dates come in as data.

- **Server** (`src/server/queries/events.ts`): `listMyEvents()` calls `requireUser()`, reads `db.eventMember.findMany({ where: { userId }, select: { role, event: { select: { id, name, status, createdAt } } } })`, and returns `buildEventList(rows)` as `MyEventDto[]` (new objects, never the Prisma rows). It takes no arguments, so there's no client input for Zod.
- **UI** (`src/app/events/page.tsx`, new): a Server Component that renders the list or the empty state. Status and role labels move to `src/app/events/event-labels.ts` so the list and the manage page share them.

**TDD commits.** As in #15: each test-first step makes two commits. The OK at the RED STOP also approves committing the test and stub as `test(events): [RED] … (#16) [plan n/4]`. After GREEN, the checks, and the diff STOP, the step commits `feat(events): [GREEN] … (#16) [plan n/4]`.

## Step 1 of 4: One entry per event, newest first, with every role (AC1, test-first)

**Files:** `src/domain/event-list.test.ts` (new); `src/domain/event-list.ts` (new). At RED it's a stub with the types above (without `canManage`) that returns `[]`.

**Tests (RED), in `describe("buildEventList (AC1)")`:**

- Two rows for one event (`ORGANIZER`, `JUDGE`) give one entry with `roles: ["ORGANIZER", "JUDGE"]`, and its `id`, `name`, `status` copied from the event.
- Roles come out in the fixed order whatever the input order: rows `TEAM`, `ORGANIZER`, `JUDGE` for one event give `["ORGANIZER", "JUDGE", "TEAM"]`.
- Three events given in shuffled order come out by `createdAt`, newest first.
- Two events with the same `createdAt` come out in ascending ID order.
- No rows give `[]` (the domain half of AC3).
- fast-check property: events with unique IDs and `createdAt` drawn from four fixed UTC dates (so ties are common), and rows that each pick one of those events and a role. The output has each input event's ID exactly once, no other IDs, is sorted by (`createdAt` desc, ID asc), and each entry's `roles` are the distinct roles of that event's rows in the fixed order.

The no-rows case passes against the `[]` stub by construction. Every other case should fail on an assertion. I'll say which cases pass at RED and why.

**GREEN:** group rows by `event.id` in a `Map`, collect roles in a `Set`, sort the roles by the fixed order, and sort the entries.

**Checks:** `npx prettier --write` on both files before RED. At RED, `npx vitest run src/domain/event-list.test.ts` fails on assertions. After GREEN: `npm run typecheck`, `npm run lint`, `npm test`, `npm run format:check`. Show the diff (new files included) and STOP.

**Commits:** `test(events): [RED] one list entry per event, newest first, with every role (#16) [plan 1/4]`, then `feat(events): [GREEN] one list entry per event, newest first, with every role (#16) [plan 1/4]`.

## Step 2 of 4: Only organizer entries can be managed (AC2, test-first)

**Files:** `src/domain/event-list.test.ts` (add tests); `src/domain/event-list.ts`. The RED stub adds `canManage: boolean` to `EventListEntry` and sets it to `false`, so the types line up and the test fails on assertions.

**Tests (RED), in `describe("buildEventList (AC2)")`:**

- `it.each` over role sets: `ORGANIZER`, `ORGANIZER + JUDGE`, `TEAM + ORGANIZER` → `canManage: true`; `JUDGE`, `TEAM`, `JUDGE + TEAM` → `false`.
- fast-check property, reusing Step 1's generator: for every entry, `canManage === roles.includes("ORGANIZER")`.

The three `false` cases pass against the `false` stub by construction; the `true` cases and the property fail on assertions.

**GREEN:** set `canManage` with `hasEventRole` from `src/domain/event-access.ts` (the event's rows mapped to `{ eventId, role }`, allowed `["ORGANIZER"]`), so the organizer rule lives in one function. No test edits.

**Checks and commits:** as in Step 1. `test(events): [RED] only organizer entries can be managed (#16) [plan 2/4]`, then `feat(events): [GREEN] only organizer entries can be managed (#16) [plan 2/4]`.

## Step 3 of 4: `listMyEvents()` query and the CLAUDE.md exception (AC1, AC4, not test-first)

Not test-first: the server layer has no integration-test harness yet (`tests/integration/` is planned), and the logic it calls is covered by Steps 1–2. The browser check covers the redirect, and the missing integration test is a PR follow-up.

**Files:**

- `src/server/queries/events.ts`: add `MyEventDto` (`{ id, name, status, roles, canManage }`) and `listMyEvents()` as in Design, with a doc comment saying why it calls `requireUser()` and not `requireEventRole`, and that `where: { userId }` must never come from the client.
- `CLAUDE.md`, in the three places the one-event rule is stated:
  - Architecture, `src/server/`: after "authorize (event role)", add that the two cross-event exceptions are listed under Security.
  - Security, Broken access control: name two exceptions: `createEvent` (as now) and `listMyEvents`, which spans events and so calls `requireUser()`, takes no client input, and filters every row by the session's `userId`. Keep "don't copy these patterns elsewhere".
  - Definition of Done: "Every new action or query calls `requireEventRole` (except the two listed under Security)…".

**Checks:** `npm run typecheck`, `npm run lint`, `npm test`, `npm run format:check`. Show the diff and STOP.

**Commit:** `feat(events): add the listMyEvents query (#16) [plan 3/4]`

## Step 4 of 4: The `/events` page and shared labels (AC1–AC4, not test-first)

Not test-first: UI only, and the repo has no component test runner.

**Files:**

- `src/app/events/event-labels.ts` (new): `STATUS_LABELS: Record<EventStatus, string>` (moved unchanged from the manage page) and `ROLE_LABELS: Record<EventRole, string>` (`Organizer`, `Judge`, `Team`).
- `src/app/events/[eventId]/manage/page.tsx`: import `STATUS_LABELS` from the new module instead of defining it. Nothing else changes, including its authorization.
- `src/app/events/page.tsx` (new), default export `MyEventsPage`:
  - `const events = await listMyEvents();` (signed-out visitors are redirected to sign-in inside it, AC4).
  - `<main className="mx-auto w-full max-w-2xl px-4 py-8">` and `<h1>My events</h1>`, like the other event pages.
  - Empty (AC3): "You don't have any events yet." (written as a JS string so `react/no-unescaped-entities` doesn't trip) and a `next/link` "Create an event" to `/events/new`, styled like the home page's primary button.
  - Otherwise a `<ul>` with one `<li key={event.id}>` per entry (AC1): the name, as `` <Link href={`/events/${event.id}/manage`}> `` when `canManage` and as plain text otherwise (AC2), then a muted line "Status: {STATUS_LABELS[status]} · Your roles: {roles mapped through ROLE_LABELS, joined with ", "}". Names get `break-words`, so a long name wraps at 375 px. Event names are rendered as text, never as HTML.

**Checks:** `npm run typecheck`, `npm run lint`, `npm test`, `npm run format:check`. Show the diff (new files included) and STOP.

**Commit:** `feat(events): list my events at /events (#16) [plan 4/4]`

## Verification (skill Step 6)

1. `npm run dev` in the background. In the Playwright MCP browser, take a `browser_snapshot` of `http://localhost:3000/` to see whether the existing session is signed in. Viewport 375 × 812: `/events` isn't a judge page, but judges will open it on their phones.
2. **Signed out** (now, or after the operator signs out in the window): open `/events` and confirm the final URL is Clerk's sign-in, not `/events` (AC4). Record the host and path only, with no query parameters or tokens.
3. If signing in is needed, ask the operator to sign in by hand in the Playwright window. No credentials in chat.
4. **Signed in**, open `/events`:
   - AC1: each event appears once, with status and roles. `browser_evaluate` collects the list items' text to check for duplicates. Newest first: if the list has two or more events, compare against what's known (for example, an event created earlier in this check through `/events/new`, only with the operator's OK, since that adds a row through the app's own form). Otherwise record it as covered by the unit tests only.
   - AC2: every organizer entry's link `href` is `/events/{id}/manage`, and clicking one opens the page whose heading is the event's name. A judge- or team-only entry has no `a` element, but only if such data exists; otherwise that's a recorded gap, covered by the Step 2 unit tests.
   - AC3: only if the session's user has no events (or a second test user is available); otherwise a recorded gap, covered by the no-rows unit test.
   - AC4, other users' events: only if a second user's event is available; otherwise a recorded gap. The `where: { userId }` filter is then covered by code review only.
   - 375 px: `document.documentElement.scrollWidth <= document.documentElement.clientWidth`.
5. After each check, write which Playwright tools ran and the output that decided it.
6. Screenshots: element screenshots of `main` only (no header avatar or account details): `docs/hw5/screenshots/16-events-list-ac1-ac2.png` for the list, `…-ac3.png` for the empty state if reachable, and `…-ac4.png` for the sign-in page shown after the redirect. The list's correctness on other users' events is text evidence only.
7. Stop the dev server, report each criterion as pass, fail, or not checkable with this data, then STOP before committing the screenshots: `docs(hw5): add browser screenshots for the /events list (#16)`.

## Commands used (checked against `.claude/settings.json`)

Allowed: `npx vitest run …`, `npm run typecheck|lint|test|format:check|dev`, `git status`, `git diff`, `git add <path>`. Ask: `git commit`, `git push`. Not listed (will prompt): `npx prettier --write <file>`, `git --no-pager diff --no-index /dev/null <new file>` (to show untracked files), `gh pr create`. Nothing here is on the `deny` list; no `curl`, and headers aren't needed.

## Known gaps and follow-ups (for the PR)

- No integration test proves `listMyEvents()` never returns another user's events, or that a signed-out request is redirected; add both when `tests/integration/` exists. Until then the Definition of Done's "test proving unauthorized roles are rejected" isn't met for this query.
- Fixture-dependent browser checks (judge- or team-only entries, multiple roles, the empty state, another user's events) are recorded as gaps if the data isn't available at Step 6.
- Nothing links to `/events` yet (home page or header).
- The list has no pagination or cap.
- `EventMember` has no `teamId` and there's no `Team` model, although CLAUDE.md's domain model describes them.
