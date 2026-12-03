# Explore: #38 Add the Team, Invite, Conflict, Assignment, and score models

2026-12-03 · Explore phase (read-only) · Issue #38

## Summary

The schema has only `Event`, `Criterion`, and `EventMember`. This issue adds the rest of CLAUDE.md's domain model in one migration: `Team`, `Invite`, `Conflict`, `Assignment`, a per-criterion `Score`, and `EventMember.teamId`. #42, #43, #45, #46, #57, #59, #60, #39, and #40 all read or write these tables, and #37 allows only one open migration PR at a time, so this migration has to settle every column and constraint those issues need. No domain or authorization code changes, so nothing here is strict TDD. The constraints Prisma can't express (a `CHECK` that only TEAM members have a team) have to be added to the generated SQL by hand. Unit tests can't see the database, so AC2 and AC3 need a database-level check (Q6) until #39's integration tests exist.

## What exists

- `prisma/schema.prisma`
  - `generator client` uses `prisma-client-js` with output `../src/generated/prisma`. `datasource db` has only `provider = "postgresql"`; the URL is in `prisma.config.ts` (`DATABASE_URL_UNPOOLED`).
  - Enums `EventStatus` (`DRAFT`, `JUDGING`, `CLOSED`, `RELEASED`) and `EventRole` (`ORGANIZER`, `JUDGE`, `TEAM`).
  - `Event`: `id` (cuid), `name`, `status`, `judgesPerTeam`, `scaleMin`, `scaleMax`, `createdAt`, `updatedAt`, `criteria`, `members`. A doc comment says settings have no database defaults because `src/domain/rubric.ts` owns them.
  - `Criterion`: `eventId` (cascade on event delete), `name`, `weight`, `position`; unique on `(eventId, position)`.
  - `EventMember`: `eventId` (cascade), `userId` (Clerk user ID; there is no User table), `role`, `createdAt`; unique on `(eventId, userId, role)`, index on `userId`. A user can hold several roles in one event as separate rows (the #40 seed gives the developer all three).
- `prisma/migrations/`: one migration, `20261119213730_create_event_rubric`, plus `migration_lock.toml`. `npx prisma migrate status` (read-only) against the database in `.env`: "1 migration found … Database schema is up to date!", so there is no drift for `migrate dev` to want to reset.
- `src/server/db.ts`: the shared `db` client with `@prisma/adapter-neon`, imported from `@/generated/prisma`.
- `src/server/auth.ts`: `requireEventRole(eventId, roles)` reads `db.eventMember.findMany({ where: { eventId, userId } })` and returns `{ userId, eventId }`. It does not return a member ID.
- `src/server/queries/events.ts` and `src/server/actions/events.ts`: the only code that touches the database today. Both select explicit fields, so new relations on `Event` don't change their results.
- `src/domain/scoring.ts`: a domain `Assignment` type `{ judgeId: string; teamId: string; weightedScore: number | null }`, and `teamScores` groups by `judgeId`. Any string ID works, so either answer to Q1 fits it.
- `src/domain/event-access.ts`, `src/domain/rubric.ts`: the domain `EventRole` and `EventStatus` types that server code uses instead of Prisma's enums.
- `package.json`: Prisma 7.10.1 (`prisma`, `@prisma/client`, `@prisma/adapter-neon`). `db:migrate` is `prisma migrate dev`; `db:generate` is `prisma generate`. No `test:integration` script yet (#39).
- `.claude/settings.json`: `npm run *` is allowed; `npm run db:migrate` and `npm run db:migrate *` are `ask`; `git commit` and `git push` are `ask`; `curl`, `prisma migrate reset`, and `prisma db push --force-reset` are denied. `npx prisma …` isn't listed, so it falls to the permission mode.
- CLAUDE.md "Domain model" already lists Team, Invite, Conflict, Assignment, and `EventMember.teamId`, but doesn't say what a judge reference points at or that scores are rows per criterion.

**Prisma 7.10.1 CLI (installed, `npx prisma migrate dev --help`)**

- `migrate dev` takes `--name` and `--create-only` ("Create a new migration but do not apply it"). So the hand-edited `CHECK` (Q3) fits AC4: `npm run db:migrate -- --name <name> --create-only`, add the lines, then `npm run db:migrate` to apply it. Both runs are `ask` in settings.

**Composite same-event keys (checked in a scratchpad copy, not in the repo)**

- A throwaway schema with the models below passed `npx prisma validate`, and `npx prisma migrate diff --from-empty --to-schema … --script` (offline) produced, for example, `FOREIGN KEY ("judgeId", "eventId") REFERENCES "EventMember"("id", "eventId") ON DELETE CASCADE` and `FOREIGN KEY ("teamId", "eventId") REFERENCES "Team"("id", "eventId") ON DELETE CASCADE`. Prisma accepts one `eventId` column shared by several relations, and a nullable `teamId` in a composite relation (`EventMember.team Team?`). Postgres's default `MATCH SIMPLE` skips the key when `teamId` is NULL.

## What the acceptance criteria need

| AC                     | Change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | How to check it                                                                                                                                                 |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC1 tables             | New models: `Team` (`eventId`, `name`, `description?`, `tableNumber?`, `demoUrl?`, timestamps); `Invite` (`eventId`, `role EventRole`, `teamId?`, `tokenHash @unique`, `expiresAt`, `revokedAt?`, `createdAt`); `Conflict` (`eventId`, `judgeId`, `teamId`, `declaredBy` as a new enum `ConflictSource { JUDGE ORGANIZER }`, `createdAt`); `Assignment` (`eventId`, `judgeId`, `teamId`, `comment?`, `submittedAt?`, timestamps); `Score` (`assignmentId`, `criterionId`, `value Int`). Relation lists on `Event` and `Criterion`. | Read the generated `migration.sql`; `npm run db:migrate` applies it; `npx prisma migrate status` reports 2 migrations, up to date.                              |
| AC2 team member        | `EventMember.teamId String?` with a relation to `Team`. "One team" already follows from `@@unique([eventId, userId, role])`: a user has at most one TEAM row per event, and it has one `teamId`. "Set only for TEAM" needs a `CHECK` (Q3).                                                                                                                                                                                                                                                                                         | Database check (Q6): a TEAM member without a team and a JUDGE with a team are both rejected.                                                                    |
| AC3 uniqueness, delete | `@@unique([eventId, judgeId, teamId])` on `Assignment` and `Conflict`; `@@unique([assignmentId, criterionId])` on `Score`. Every new table has `eventId` with `onDelete: Cascade`; `Score` cascades through `Assignment` and `Criterion`.                                                                                                                                                                                                                                                                                          | Database check (Q6): duplicates are rejected, and deleting the event leaves no rows in any table.                                                               |
| AC4 migration          | One migration under `prisma/migrations/`, created with `npm run db:migrate -- --name add-judging-models` (plus `--create-only` if Q3 is yes). Then `npm run db:generate`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run format:check`.                                                                                                                                                                                                                                                                                 | Exactly one new folder in `git status`. A second `npm run db:migrate` reports no schema changes, which shows Prisma won't try to drop the hand-written `CHECK`. |
| AC5 CLAUDE.md          | Update the "Domain model" lines for whatever Q1–Q4 settle: what `judgeId` points at, `Score` rows, and the `CHECK`. CLAUDE.md is a shared file under #37, so Yunhong should hear about the change before the PR.                                                                                                                                                                                                                                                                                                                   | Read the section against the schema in the diff.                                                                                                                |

## Open questions

1. **Judge reference (the issue's question).** I recommend that `Assignment.judgeId` and `Conflict.judgeId` point at the judge's `EventMember.id` (their JUDGE row), not the Clerk `userId`:
   - The database can then guarantee the judge is a member of this event (with Q2's composite key), and deleting the membership deletes their assignments and conflicts (`onDelete: Cascade`), which is the "gap left by a removed judge" that #43 re-fills. With a bare `userId`, a removed judge's rows would stay and still look valid.
   - It points at the JUDGE row specifically, so the seed's developer account, which also holds ORGANIZER and TEAM rows, stays unambiguous.
   - Cost: `requireEventRole` returns `userId`, not a member ID, so judge queries filter by relation: `where: { eventId, judge: { userId } }`. The database can't check that the member's role is `JUDGE` without a trigger, so that stays a server check in #43 and #45.

   EventMember ID with cascade, or Clerk `userId`?

2. **Same-event integrity.** I recommend composite foreign keys so a row can only point at a team or judge of its own event: `(teamId, eventId) → Team(id, eventId)` on `EventMember`, `Invite`, `Conflict`, and `Assignment`, and `(judgeId, eventId) → EventMember(id, eventId)` on `Conflict` and `Assignment`. This needs `@@unique([id, eventId])` on `Team` and `EventMember`. It backs up CLAUDE.md's "check that the resource belongs to the event" in the database. I'd leave `Score` with just `assignmentId` and `criterionId`: #57 already has to read the event's criteria to check one score per criterion and the scale, so a criterion from another event fails there, and adding `eventId` to `Score` would complicate its nested writes. Composite keys as described, with `Score` left plain?
3. **"Set only for TEAM" (AC2).** Prisma can't express a `CHECK`, so either:
   - (a) I add `CHECK (("role" = 'TEAM') = ("teamId" IS NOT NULL))` to `EventMember` by hand in the generated migration, and the same rule to `Invite` (a team invite names a team; a judge invite doesn't). This is recommended: it holds no matter which code writes the row.
   - (b) The rule lives only in #42's server code.

   Also, should the database stop `ORGANIZER` invites (`"role" <> 'ORGANIZER'`)? #42 makes only judge and team invites. I'd leave that to #42's domain code, so co-organizer invites stay possible without a migration. (a) without the organizer check?

4. **Columns that would otherwise need a second migration.** My defaults; please correct any:
   - `Team.name` unique per event (`@@unique([eventId, name])`), since #42 adds teams by name and two teams with one name would confuse judges.
   - `Team.description`, `tableNumber`, and `demoUrl` optional, because #42 creates teams by name only and #47 fills in details later. `tableNumber` is a `String?` so "12" and "B4" both work; it is display-only.
   - Invites are multi-use until they expire or are revoked, so `Invite` has no `usedAt` or `acceptedBy`. That matches #42's AC1 ("a judge invite link and one link per team") and answers half of #42's open questions. Is that settled, or still #42's call?
   - No `Score.comment`: the comment is per assignment, as in CLAUDE.md.
5. **Which database the migration changes.** `npm run db:migrate` applies the migration to the database in `DATABASE_URL_UNPOOLED`. #37 says each of us develops on our own Neon branch. I can't read `.env`. Does it point at your own Neon development branch, and not at production or Yunhong's?
6. **How to prove AC2 and AC3 before #39.** Unit tests have no database. I recommend a SQL script in the scratchpad (not committed), run against your dev branch with `npx prisma db execute` inside `BEGIN … ROLLBACK`, so nothing persists. It would insert one event's rows, then check that each of these fails: a duplicate assignment, a duplicate conflict, a duplicate score, a TEAM member without a team, a JUDGE member with a team, and an assignment that points at another event's team. Then it deletes the event and checks that every table is empty for it. Each expected failure is caught; an unexpected success raises an error, so the command succeeds only if every check passed. The output goes in the PR, and the same cases become a follow-up for #39's integration tests. The other option is to only read the SQL and leave all behavior checks to #39. Script, or SQL review only?

Out of scope (follow-ups for the PR):

- After the merge, Yunhong runs `npm run db:migrate` on her own Neon branch.
- #39's factories should build `Team`, `Invite`, `Conflict`, `Assignment`, and `Score` rows, and its integration tests should cover the constraints from Q2, Q3, and Q6.
- Server-side checks that the database can't make: the judge's role is `JUDGE` (#43, #45), a score's criterion belongs to the event and is within the scale (#57), and an invite's role is allowed (#42).
- Prisma reports that 8.0.0-rc is available. This issue stays on 7.10.1.

## Files read

- `prisma/schema.prisma`, `prisma/migrations/20261119213730_create_event_rubric/migration.sql`, `prisma.config.ts`, `package.json`
- `src/server/db.ts`, `src/server/auth.ts`, `src/server/actions/events.ts`, `src/server/queries/events.ts`
- `src/domain/scoring.ts`, `src/domain/event-access.ts`, `src/domain/rubric.ts` (first 80 lines)
- `.claude/settings.json`, `docs/explore/16-events-list.md` (format)
- Issues #37, #39, #40, #42, #43, #45, #46, #57, #59, #60 (`gh issue view`)
- `npx prisma --version`, `npx prisma migrate dev --help`, `npx prisma migrate diff --help`, `npx prisma migrate status`
