# Explore: #39 Integration tests against Postgres and test factories

2026-12-03 · Explore phase (read-only) · Issue #39 · Stacked on #38 (PR #68, `feat/38-domain-schema` at 13fe564)

## Summary

CLAUDE.md requires integration tests that prove non-permitted roles are rejected, but there is no harness. This issue adds `npm run test:integration`. The command runs `tests/integration/**` with Vitest against a real Postgres named by `TEST_DATABASE_URL`, with each test starting from a clean database. It also adds `tests/factories.ts` and a first test file showing that `getManageEvent` rejects a judge, a team member, a non-member, and a member of another event.

The app's runtime client uses `@prisma/adapter-neon`, which talks to Neon over WebSockets and can't reach a plain Postgres service like the one a CI job provides. So the tests need a TCP driver adapter, injected at the `@/server/db` module boundary. Production code stays unchanged. Only the Clerk identity is stubbed. `requireEventRole`, `hasEventRole`, Zod, Prisma, and Next's real `notFound()` all run for real. The authorization code already exists and is correct, so a new test can't fail first. Negative controls (a temporary break in the code) prove each assertion can fail (Q6).

## What exists

- `package.json`: `test` is `vitest run --passWithNoTests`; there is no `test:integration` script. Prisma 7.10.1 (`prisma`, `@prisma/client`, `@prisma/adapter-neon`), Vitest 5.1.1, Next 16.4.6, Clerk 7.10.4. `@prisma/adapter-pg` and `pg` aren't installed.
- `vitest.config.mts`: `environment: "node"`, `include: ["src/**/*.test.ts"]`, `@` alias to `src`. So `tests/integration/**` is already outside `npm test`.
- `prisma.config.ts`: `import "dotenv/config"`, then `datasource.url = env("DATABASE_URL_UNPOOLED")`. The Prisma CLI loads this config even for `--help`, and fails if the variable is missing.
- `src/server/db.ts`: builds `new PrismaClient({ adapter: new PrismaNeon({ connectionString: process.env.DATABASE_URL }) })` when the module loads, and caches it on `globalThis` outside production. Every server file imports `db` from `@/server/db`.
- `src/server/auth.ts`:
  - `requireUser()` calls `auth.protect()` from `@clerk/nextjs/server`.
  - `requireEventRole(eventId, roles)` validates the ID with `z.cuid()`, reads `db.eventMember.findMany({ where: { eventId, userId } })`, checks it with `hasEventRole` (`src/domain/event-access.ts`), and calls `notFound()` on any failure. It logs denials with `console.warn`.
- `src/server/queries/events.ts`: `getManageEvent(eventId: unknown)` calls `requireEventRole(eventId, ["ORGANIZER"])`, then reads the event and its criteria in `position` order, and returns `ManageEventDto`.
- `prisma/schema.prisma` and two migrations (`20261119213730_create_event_rubric`, `20261203193138_add_judging_models` from #38). The second migration adds by hand the CHECK constraints `EventMember_teamId_only_for_team` and `Invite_teamId_only_for_team`. No migration names `public` or sets `search_path`.
- `tsconfig.json` includes `**/*.ts` and `**/*.mts`, so `tests/**` and a new Vitest config are typechecked. ESLint uses the flat config with Next's presets and covers them too.
- `.env.example`: Neon `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, and the Clerk keys. No `TEST_DATABASE_URL`.
- `.claude/settings.json`: `npm run *` and `npx vitest *` are allowed. `npm install *` is `ask`. `curl`, `prisma migrate reset`, and `prisma db push --force-reset` are denied.
- No `.github/workflows/` (#53 owns CI) and no `tests/` folder.

**Checked against installed packages and the registry (no installs):**

- `@prisma/adapter-pg@7.10.1` (registry) depends on `pg ^8.16.3`, `@types/pg ^8.16.0`, and `@prisma/driver-adapter-utils 7.10.1`, so one dev dependency brings the driver and its types. From its `index.d.ts` (tarball unpacked in the session scratchpad, not the repo): `new PrismaPg(poolOrConfig: pg.Pool | pg.PoolConfig | string, options?: { schema?: string })`. The `schema` option sets the schema in generated queries.
- `prisma migrate deploy --help` (7.10.1): options `--config` and `--schema` only. The URL comes from the config. `dotenv` doesn't override variables that are already set, so a child process started with `DATABASE_URL_UNPOOLED=<test url>` migrates the test database even if a developer has a `.env`.
- Next 16 `notFound()` (`node_modules/next/dist/client/components/not-found.js`) throws `new Error("NEXT_HTTP_ERROR_FALLBACK;404")`, with `digest` set to the same string. A test can assert on that digest with the real function.
- Vitest 5.1.1 config types include `globalSetup`, `provide`/`inject`, `fileParallelism`, and `projects`.

**Probe against the isolated test Postgres (15.16 at `TEST_DATABASE_URL`):** `DATABASE_URL_UNPOOLED="$TEST_DATABASE_URL?schema=explore_39_<pid>" npx prisma migrate deploy` created the missing schema, and "All migrations have been successfully applied". The schema had all 8 tables plus `_prisma_migrations`, and both CHECK constraints. I then dropped it with `DROP SCHEMA … CASCADE`. The database already had a schema named `integration_39_probe` that this session didn't create; I left it alone.

## What the acceptance criteria need

| AC                          | Change                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | How to check it                                                                                                                                                                                          |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC1 command and clean state | `vitest.integration.config.mts` (`include: ["tests/integration/**/*.test.ts"]`, node, `@` alias, `globalSetup`, `setupFiles`, `fileParallelism: false`). The script is `"test:integration": "vitest run --config vitest.integration.config.mts"`. `globalSetup` fails if `TEST_DATABASE_URL` is unset, creates a unique schema, runs `prisma migrate deploy` into it, and drops it on teardown. A `beforeEach` truncates every app table. `.env.example` gets `TEST_DATABASE_URL`. | Run `npm run test:integration` with the synthetic URL. A test that checks the tables are empty at its start, run after a test that wrote rows. Without the variable, the run fails with a clear message. |
| AC2 factories               | `tests/factories.ts`: `createEvent` (valid default rubric, criteria weights summing to 100), `createMember` (ORGANIZER, JUDGE, or TEAM; TEAM requires a team), `createTeam`, `createAssignment`, `createConflict`. All take the test client, use unique defaults, and accept overrides.                                                                                                                                                                                            | A factories test file creates each kind of row and reads it back; it also checks that a TEAM member without a team is rejected by the real CHECK constraint.                                             |
| AC3 `getManageEvent`        | `tests/integration/manage-event.test.ts`: one event, plus a second event. Calls come from its organizer (control, returns the DTO with criteria in order), its judge, its team member, a signed-in non-member, and an organizer of the other event. Each rejected call fails with digest `NEXT_HTTP_ERROR_FALLBACK;404`.                                                                                                                                                           | Run the integration tests, then do the negative controls from Q6.                                                                                                                                        |
| AC4 CI-ready                | Nothing Neon-specific: `@prisma/adapter-pg` over TCP, real migrations, and one `TEST_DATABASE_URL`. The documented command is `TEST_DATABASE_URL=postgresql://… npm run test:integration`. No workflow edits (#53).                                                                                                                                                                                                                                                                | Run it against the isolated Postgres 15 service, with no `.env` present.                                                                                                                                 |
| AC5 CLAUDE.md               | Move `npm run test:integration` from "Planned" to "Commands", with the variable and the clean-database rule. In "Testing strategy", drop "(planned)" from integration tests and factories. In the 2026-11-19 lesson, keep "no CI" and drop "no integration tests".                                                                                                                                                                                                                 | Read the diff.                                                                                                                                                                                           |

## Open questions

1. **New dev dependency.** CLAUDE.md says to ask before adding one. Proposal: `@prisma/adapter-pg@7.10.1` (exact, matching Prisma) as a devDependency only. It brings `pg` and `@types/pg` with it. `src/server/db.ts` and the production bundle don't change. OK to run `npm install --save-dev --save-exact @prisma/adapter-pg@7.10.1`?
2. **Injecting the client.** Proposal: a Vitest setup file calls `vi.mock("@/server/db", () => ({ db: testDb }))`, so `@prisma/adapter-neon` is never loaded. `testDb` is `new PrismaClient({ adapter: new PrismaPg({ connectionString }, { schema }) })` for the run's schema. The alternative is a test seam in `db.ts`, which changes production code, so I don't propose it. OK?
3. **Stubbing identity.** Proposal: `vi.mock("@clerk/nextjs/server")` so that `auth.protect()` returns the user a test set with `signInAs(userId)`. Signed-out calls throw a clearly named test error, because the real 401 or redirect is Clerk's and isn't part of AC3. Everything else stays real: Zod, `hasEventRole`, Prisma, `notFound()`. Should the AC3 file also cover signed-out and malformed IDs, or keep exactly the four roles in the issue (my default, with the others listed as follow-ups)?
4. **Isolation.** Proposal: one disposable schema per run, named `it_<timestamp>_<random>`, created and migrated in `globalSetup` and dropped in teardown. Tests run in a single file at a time (`fileParallelism: false`), and `TRUNCATE … RESTART IDENTITY CASCADE` runs on every table except `_prisma_migrations` before each test. The run never touches `public` or any other schema, so it can't damage a shared database. Is one schema per run with truncation enough, or do you want a schema per test file? A schema per file would allow parallel files, but each file would pay for its own migration.
5. **A missing `TEST_DATABASE_URL`.** Proposal: the run fails at once with a message naming the variable, rather than skipping. A CI job can then never pass with zero tests. OK?
6. **TDD for authorization tests.** CLAUDE.md requires strict TDD for authorization rules, but the rule (`requireEventRole` and `hasEventRole`) already exists and is correct, so a new test can't honestly fail first. Proposal: no `[RED]`/`[GREEN]` labels and no claim that a baseline failed. Instead, for each rejection test, I make a temporary mutation in the working tree and show that exactly that test fails on its assertion:
   - allow `JUDGE` in `getManageEvent`
   - allow `TEAM` in `getManageEvent`
   - make `hasEventRole` ignore `eventId`
   - the non-member case, which also uses the `eventId` mutation, or one that skips the role check

   I then restore the file and confirm `git diff` is empty for `src/` before each commit, and the commit body records the controls. OK?

7. **Factory scope.** The issue lists events, members, teams, assignments, and conflicts. Should I also add a `Score` factory now, or leave it to the first issue that scores? My default is to leave it, as a follow-up.

## Out of scope (follow-ups)

- CI job and Postgres service (#53).
- Coverage (`test:coverage`), e2e, mutation, and seed scripts stay planned.
- Integration tests for `listMyEvents` and `createEvent`.
