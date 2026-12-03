# Plan: #38 Add the Team, Invite, Conflict, Assignment, and score models

2026-12-03 · Plan phase · Issue #38 · Branch `feat/38-domain-schema` · Explore note: `docs/explore/38-domain-schema.md` (commit f34853a)

## Answers to the open questions

All six as recommended in the explore note:

1. **Judge reference:** `Assignment.judgeId` and `Conflict.judgeId` point at the judge's `EventMember.id` (their JUDGE row), with `onDelete: Cascade`. Judge queries filter with `judge: { userId }`. The server checks that the member's role is `JUDGE` (#43, #45).
2. **Same-event integrity:** composite foreign keys `(teamId, eventId) → Team(id, eventId)` on `EventMember`, `Invite`, `Conflict`, `Assignment`, and `(judgeId, eventId) → EventMember(id, eventId)` on `Conflict` and `Assignment`, backed by `@@unique([id, eventId])` on `Team` and `EventMember`. `Score` stays plain (`assignmentId`, `criterionId`); #57 checks the criterion against the event.
3. **"Set only for TEAM":** a hand-written `CHECK (("role" = 'TEAM') = ("teamId" IS NOT NULL))` on `EventMember` and on `Invite`. No database ban on `ORGANIZER` invites.
4. **Columns:** `Team.name` unique per event; `description`, `tableNumber` (`String?`), `demoUrl` optional; invites are reusable until they expire or are revoked (no `usedAt`); comments are per assignment only.
5. **Database:** `.env`'s `DATABASE_URL_UNPOOLED` is the user's own Neon development branch.
6. **Proof of AC2 and AC3:** a SQL check script in the scratchpad (not committed), run with `npx prisma db execute` inside `BEGIN … ROLLBACK`. Its output goes in the PR; the same cases become a #39 follow-up.

## Context

The schema has only `Event`, `Criterion`, and `EventMember` (`prisma/schema.prisma`, one migration `20261119213730_create_event_rubric`). Every remaining user story needs teams, invites, conflicts, assignments, and scores, and #37 allows one open migration PR at a time, so this one migration adds all of CLAUDE.md's domain model. That way nobody else needs a migration during the project. #42, #43, #45, #46, #57, #59, #60, #39, and #40 build on these tables.

No domain or authorization rule changes, so neither step is test-first. Unit tests can't reach the database, so AC2 and AC3 are proven by the rolled-back SQL check in step 1.

Permissions (`.claude/settings.json`): `npm run db:migrate *` and `git commit *` are `ask`; `npx prisma format|validate|migrate status|db execute` and `npx prettier` aren't listed in `allow` or `deny`. Nothing in this plan is denied (no `curl`, `migrate reset`, or `db push --force-reset`). Browser verification isn't needed (see the end of this plan).

## Step 1 of 2: Schema, migration, and database check (not test-first)

**Files:** `prisma/schema.prisma`, new `prisma/migrations/<timestamp>_add_judging_models/migration.sql`. Scratchpad only (not committed): `38-precheck.sql`, `38-schema-checks.sql`, and `38-schema-checks-broken.sql`.

Schema changes (shape as validated in the explore probe):

- `enum ConflictSource { JUDGE ORGANIZER }`.
- `Event`: add `teams Team[]`, `invites Invite[]`, `conflicts Conflict[]`, `assignments Assignment[]`.
- `Criterion`: add `scores Score[]`.
- `EventMember`: add `teamId String?` and `team Team? @relation(fields: [teamId, eventId], references: [id, eventId], onDelete: Cascade)`, plus `conflicts Conflict[]` and `assignments Assignment[]` (rows where this member is the judge), and `@@unique([id, eventId])`. Doc comment: the `CHECK` lives in the migration.
- `Team`: `id`, `eventId` (cascade), `name`, `description String?`, `tableNumber String?` (display only), `demoUrl String?` (never fetched by the server), `createdAt`, `updatedAt @updatedAt`, relation lists; `@@unique([eventId, name])`, `@@unique([id, eventId])`.
- `Invite`: `id`, `eventId` (cascade), `role EventRole`, `teamId String?` with the composite team relation (cascade), `tokenHash String @unique` (the token itself is never stored), `expiresAt DateTime`, `revokedAt DateTime?`, `createdAt`.
- `Conflict`: `id`, `eventId` (cascade), `judgeId` + `judge EventMember` (composite, cascade), `teamId` + `team Team` (composite, cascade), `declaredBy ConflictSource`, `createdAt`; `@@unique([eventId, judgeId, teamId])`.
- `Assignment`: `id`, `eventId` (cascade), `judgeId` + `judge` and `teamId` + `team` as in `Conflict`, `comment String?`, `submittedAt DateTime?` (null until submitted), `createdAt`, `updatedAt @updatedAt`, `scores Score[]`; `@@unique([eventId, judgeId, teamId])`.
- `Score`: `id`, `assignmentId` (cascade), `criterionId` (cascade), `value Int` (the scale is checked in `src/domain`); `@@unique([assignmentId, criterionId])`.
- No database defaults for settings, as the `Event` doc comment says.

Sequence:

1. Edit the schema, then `npx prisma format` and `npx prisma validate`.
2. **Pre-check (read-only):** `npx prisma db execute --file <scratchpad>/38-precheck.sql`, a `DO` block that raises if any `EventMember` has role `TEAM` (rows hand-added for #16's browser check would break the new `CHECK`, because no team exists for them). If it raises, STOP: the user deletes those rows by hand (Prisma Studio or the Neon console) or picks another option. I won't write to the database outside the migration.
3. `npm run db:migrate -- --name add_judging_models --create-only` (asks). Read the generated SQL: 5 new tables, 1 enum, `EventMember.teamId`, the unique indexes, and the foreign keys with `ON DELETE CASCADE`.
4. Append to that `migration.sql`, under a comment saying Prisma can't express `CHECK` constraints:
   - `ALTER TABLE "EventMember" ADD CONSTRAINT "EventMember_teamId_only_for_team" CHECK (("role" = 'TEAM') = ("teamId" IS NOT NULL));`
   - `ALTER TABLE "Invite" ADD CONSTRAINT "Invite_teamId_only_for_team" CHECK (("role" = 'TEAM') = ("teamId" IS NOT NULL));`
5. `npm run db:migrate` (asks) to apply it. Then `npm run db:migrate` once more: it must report no schema change and create no folder, which shows Prisma won't try to drop the hand-written `CHECK`s (AC4). `npx prisma migrate status`: 2 migrations, up to date.
6. `npm run db:generate`.
7. **Database check (AC2, AC3):** `npx prisma db execute --file <scratchpad>/38-schema-checks.sql`. The script is `BEGIN; DO $$ … $$; ROLLBACK;`, so nothing persists. It sets up two events (A and B), each with a criterion, teams, judges, a team member, invites, a conflict, an assignment, and a score, all with `chk38_` IDs. Each expected rejection runs in its own sub-block that catches only the expected error class and raises `check failed: …` if the statement succeeds:
   - AC2: a TEAM member without a team, and a JUDGE member with a team (`check_violation`); a second TEAM row for the same user in one event (`unique_violation`); a TEAM member pointing at event B's team (`foreign_key_violation`).
   - Invites: a TEAM invite without a team, a JUDGE invite with a team (`check_violation`); a duplicate `tokenHash` (`unique_violation`).
   - AC3: a duplicate assignment, a duplicate conflict, and a second score for the same assignment and criterion (`unique_violation`); an assignment pointing at event B's team, and a conflict pointing at event B's judge (`foreign_key_violation`); a duplicate team name in one event (`unique_violation`).
   - Q1 cascade: deleting a judge's membership removes their assignment and its scores.
   - AC3 delete: deleting event A leaves zero rows for it in `Criterion`, `EventMember`, `Team`, `Invite`, `Conflict`, `Assignment`, and `Score`, and event B's rows are all still there.

   Success means `prisma db execute` reports that the script ran; any failure names the case.
8. **Prove the check can fail:** run `38-schema-checks-broken.sql`, a copy with one case changed to a valid insert (a duplicate-assignment case using a different team), and show that the command fails with that case's `check failed` message.
9. `npm run typecheck`, `npm run lint`, `npm test`, `npm run format:check`.
10. Show the diff, the new migration folder, the check script, and both outputs. STOP before committing.

**Commit:** `feat(db): add the judging data model (#38) [plan 1/2]`, staging `prisma/schema.prisma` and the new migration folder by path.

## Step 2 of 2: CLAUDE.md matches the schema (not test-first)

**File:** `CLAUDE.md` (shared under #37, so the PR asks Yunhong to look at this part).

- "Domain model":
  - **EventMember**: TEAM members have a `teamId`, and only they do (a database `CHECK`).
  - **Team**: name unique within its event; description, table number (text), and demo URL optional.
  - **Conflict**: at most one per judge–team pair in an event; `declaredBy` is `JUDGE` or `ORGANIZER`.
  - **Assignment**: at most one per judge–team pair in an event; one integer `Score` per criterion; `submittedAt` is null until submitted.
  - **Invite**: has a team exactly when its role is TEAM; reusable until it expires or is revoked.
  - A new line saying that a judge is referenced by their JUDGE `EventMember` row, not the Clerk `userId`, so queries filter with `judge: { userId }`; rows that name a team or judge must be in the same event (composite foreign keys); and deleting an event, a team, or a judge's membership deletes the rows that depend on it.
- "Database (Prisma 7 + Neon)": one bullet for the new convention. Prisma can't express `CHECK` constraints, so they are added by hand to a migration created with `--create-only`, and Prisma leaves them alone afterwards.
- `npx prettier --write CLAUDE.md`, then `npm run format:check` and `npm run lint`. Read the section against the schema diff (AC5). Show the diff, then STOP before committing.

**Commit:** `docs(claude): describe the judging data model (#38) [plan 2/2]`

## Browser verification (`/fix-issue` step 6)

Skipped: no page, response, or header changes. The migration adds tables and a nullable column, and the existing queries in `src/server/queries/events.ts` and `src/server/actions/events.ts` select explicit fields.

## Known gaps and follow-ups (for the PR)

- No automated test covers the constraints until #39: its factories should build the new models, and its integration tests should repeat the step 1 database check cases.
- After the merge, Yunhong runs `npm run db:migrate` on her own Neon branch, after removing any hand-added TEAM memberships (the same pre-check).
- Server-side checks that the database can't make: the judge's role is `JUDGE` (#43, #45); a score's criterion belongs to the event and is within the scale (#57); an invite's role is allowed (#42).
- Prisma reports 8.0.0-rc as available; this issue stays on 7.10.1.
