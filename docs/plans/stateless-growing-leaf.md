# Plan: #39 Integration tests against Postgres and test factories

Issue #39 · Branch `chore/39-postgres-integration`, stacked on `feat/38-domain-schema` (PR #68). The PR targets `feat/38-domain-schema`, and both PRs stay unmerged. Explore note: `docs/explore/39-postgres-integration.md` (702e6d9).

## Context

CLAUDE.md's Definition of Done requires a test for every action and query proving that non-permitted roles are rejected, but there is no harness to write those tests in. This plan adds:

- `npm run test:integration`, which runs `tests/integration/**` against a real Postgres (`TEST_DATABASE_URL`), with a clean database for each test.
- `tests/factories.ts`.
- The first real coverage: `getManageEvent` rejects a judge, a team member, a non-member, and a member of another event.

It must run in CI with only a Postgres service, so no Neon and no Clerk. #53 adds the CI job.

## Answers to the open questions (approved at Explore review)

1. Install `@prisma/adapter-pg@7.10.1`, exact, as a devDependency only, with the lockfile. `src/server/db.ts` and the production runtime don't change.
2. Inject a real `PrismaClient` with `PrismaPg` over TCP at the `@/server/db` module boundary (`vi.mock`). The Neon adapter never loads in tests. Setup and catalog SQL also go through `PrismaClient` + `PrismaPg`. Tests never import `pg` directly.
3. Stub only Clerk identity (`auth.protect()`). Zod, `hasEventRole`, Prisma, and Next `notFound()` stay real. Exactly the four denials plus an organizer control; signed-out and malformed IDs are follow-ups.
4. One random, disposable schema per run, created and migrated with the real migrations, then dropped.
   - Catalog queries are parameterized (`$queryRaw` tagged templates).
   - DDL identifiers go through a strict validator and are quoted before `Prisma.raw`.
   - Resets name every table fully qualified and keep `_prisma_migrations`.
   - There is no `CASCADE`:
     - `TRUNCATE` lists every app table at once, so it needs none.
     - Teardown drops the tables, then the enums, then the schema, all `RESTRICT`.
   - The runtime harness takes no catalog-wide snapshot, because concurrent runs would make one racy. The isolation proof is the operator's sentinel, checked outside the harness.
5. A missing `TEST_DATABASE_URL` fails the run, even if `DATABASE_URL` or `DATABASE_URL_UNPOOLED` is set. Migrations use the locally installed Prisma CLI with a scoped environment.
6. For the existing auth rule:
   - Run the unmodified baseline first.
   - Make a temporary role-gate mutation and show all four denial assertions fail.
   - Restore with `trap`, and verify `src/` hashes and `git diff`.
   - No `[RED]`/`[GREEN]` history.
7. No `Score` factory.
8. The dependency and harness form one step. The factories and the `getManageEvent` coverage are separate steps.
9. `integration_39_probe` and its sentinel `Event` row (created by the operator) must survive every run.
10. CI workflow files are out of scope (#53). `npm audit` may be recorded as a baseline, but it is not an acceptance gate.

## Steps

### Step 1: dependency and harness (not test-first; test infrastructure, not a domain or authorization rule)

Files:

- `package.json`, `package-lock.json`:
  - `npm install --save-dev --save-exact @prisma/adapter-pg@7.10.1` (`ask` in settings).
  - Script `"test:integration": "vitest run --config vitest.integration.config.mts"`.
  - `npm test` is unchanged, because its include is still `src/**/*.test.ts`.
- `vitest.integration.config.mts`:
  - `include: ["tests/integration/**/*.test.ts"]`, `environment: "node"`, `@` alias as in `vitest.config.mts`.
  - `globalSetup: ["tests/integration/global-setup.ts"]`, `setupFiles: ["tests/integration/setup.ts"]`, `fileParallelism: false`.
- `tests/integration/test-schema.ts`: pure helpers.
  - `requireTestDatabaseUrl(env)` reads only `TEST_DATABASE_URL`. It throws a message naming the variable if it is missing or empty, whatever the app URLs say.
  - `newSchemaName(now: Date, randomHex: string)` returns `it_<yyyymmddhhmmss>_<8 hex>`.
  - `quoteIdent(name)` accepts only `^[A-Za-z_][A-Za-z0-9_]{0,62}$` and returns `"name"`; anything else throws. `assertTestSchemaName(name)` additionally requires `^it_\d{14}_[0-9a-f]{8}$`.
  - `withSchema(url, schema)` sets the `schema` search parameter with `URL`.
- `tests/integration/admin-db.ts`: `adminClient(url)` returns a `PrismaClient` with `PrismaPg({ connectionString: url })` for schema DDL and catalog reads.
  - `createSchema(client, schema)`: `` $executeRaw`CREATE SCHEMA ${Prisma.raw(quoteIdent(assertTestSchemaName(schema)))}` ``.
  - `dropSchema(client, schema)`:
    1. Parameterized catalog reads: `` $queryRaw`SELECT tablename FROM pg_tables WHERE schemaname = ${schema}` `` and the enum types from `pg_type` joined to `pg_namespace` with `nspname = ${schema}`.
    2. In one `$transaction`: `DROP TABLE "s"."A", "s"."B", …`, then `DROP TYPE "s"."E", …`, then `DROP SCHEMA "s"`. All three are `RESTRICT`, with every identifier passed through `quoteIdent`.
- `tests/integration/global-setup.ts`:
  1. Read the URL with `requireTestDatabaseUrl(process.env)`. Build the schema name from `new Date()` and `randomBytes(4)`, then guard it.
  2. Run `createSchema` and set `created = true` only after it succeeds.
  3. Run the local CLI, `node <require.resolve("prisma/package.json")>/../build/index.js migrate deploy`, through `execFileSync` with a scoped env: only `PATH`, `HOME`, and `DATABASE_URL_UNPOOLED=withSchema(url, schema)`. App URLs and Clerk keys are never passed.
  4. If the migration throws and `created` is true, run `dropSchema`, then rethrow. Vitest doesn't call teardown when setup throws.
  5. Call `provide("testDatabaseUrl", url)` and `provide("testSchema", schema)`.
  6. The returned teardown runs `dropSchema` only when `created` is true.
  7. The admin client is disconnected in `finally` in both setup and teardown.
- `tests/integration/test-db.ts`:
  - `testDb = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }, { schema }) })` from `inject(...)`.
  - `resetDatabase()` reads the run schema's tables with a parameterized `pg_tables` query, excluding `_prisma_migrations`. It then issues one `TRUNCATE TABLE "s"."A", "s"."B", … RESTART IDENTITY` (no `CASCADE`) with `Prisma.raw` of validated quoted identifiers.
  - `ProvidedContext` is augmented for the two injected values.
- `tests/integration/clerk-stub.ts`: `signInAs(userId)` and `signOut()`. The mocked `auth.protect()` returns `{ userId }`, or throws `Error("test stub: signed out")`.
- `tests/integration/setup.ts`:
  - `vi.mock("@/server/db", …)` returns `{ db: testDb }`.
  - `vi.mock("@clerk/nextjs/server", …)` returns `{ auth: { protect } }` from the stub.
  - `beforeEach`: `resetDatabase()` and `signOut()`.
  - `afterAll`: `testDb.$disconnect()`.
- `tests/integration/test-schema.test.ts`: unit checks of the helpers.
  - A missing or empty `TEST_DATABASE_URL` throws, even with `DATABASE_URL` and `DATABASE_URL_UNPOOLED` set.
  - The guards reject `public`, `it_x;drop`, `a"b`, and names that are too long.
  - The name format is right.
- `tests/integration/harness.test.ts`:
  - `db` from `@/server/db` is `testDb`.
  - An ORM write lands in the run schema: `db.event.create(...)`, then a schema-qualified `` $queryRaw`SELECT count(*) FROM ${Prisma.raw(`${quoteIdent(schema)}."Event"`)} WHERE id = ${id}` `` returns 1.
  - An ORM read comes from it: a row inserted with schema-qualified SQL is found by `db.event.findUnique`.
  - Clean state: at the start of the first test every app table is empty. Test A inserts an event, and test B (next) sees every table empty again.
  - `_prisma_migrations` still has 2 rows after a reset.
- `.env.example`: `TEST_DATABASE_URL="postgresql://postgres@localhost:5432/fair_n_square_test"`, with a one-line note that it is a plain Postgres used only by `npm run test:integration`.

Check:

- `npm ls @prisma/adapter-pg` shows 7.10.1, and `dependencies` doesn't change. Optionally record `npm audit` as a baseline; it is not a gate.
- `TEST_DATABASE_URL=… npm run test:integration` passes.
- `env -u TEST_DATABASE_URL DATABASE_URL=x DATABASE_URL_UNPOOLED=y npm run test:integration` fails with the message.
- After the runs, `psql` shows no `it_%` schema left.
- typecheck, lint, `npm test`, and format:check all pass.

Commit: `test(integration): add the Postgres integration test harness (#39) [plan 1/4]`.

### Step 2: factories (not test-first; test helpers)

- `tests/factories.ts` takes the client as its first argument and uses unique defaults from a module counter. Each function accepts overrides and returns the created row's ids and fields.
  - `createEvent(db, { name?, status?, judgesPerTeam?, scaleMin?, scaleMax?, criteria? })`: defaults come from `src/domain/rubric.ts` (`DEFAULT_JUDGES_PER_TEAM`, `DEFAULT_SCALE_MIN`, `DEFAULT_SCALE_MAX`), with two criteria weighted 60 and 40 (sum `TOTAL_WEIGHT`), in `position` order.
  - `createTeam(db, { eventId, name?, description?, tableNumber?, demoUrl? })`.
  - `createMember(db, { eventId, role: "ORGANIZER" | "JUDGE", userId? } | { eventId, role: "TEAM", teamId, userId? })`.
  - `createAssignment(db, { eventId, judgeId, teamId, comment?, submittedAt? })` and `createConflict(db, { eventId, judgeId, teamId, declaredBy? })`. Both first check that `judgeId` is a JUDGE member of the event and throw otherwise.
- `tests/integration/factories.test.ts`:
  - Each factory's rows are persisted and read back with `testDb`, with criteria in order and weights summing to 100.
  - Overrides apply.
  - A TEAM member without a team, inserted directly, is rejected by the real CHECK `EventMember_teamId_only_for_team`.
  - `createAssignment` with an organizer's member id throws.
- Check: same as Step 1.
- Commit: `test(integration): add test data factories (#39) [plan 2/4]`.

### Step 3: `getManageEvent` rejects non-organizers (coverage of an existing authorization rule)

- `tests/integration/manage-event.test.ts`: event A has criteria, an organizer, a judge, and a TEAM member with a team. Event B has its own organizer. Another user has no membership.
  - Control: signed in as A's organizer, the call returns the exact `ManageEventDto`, with criteria in `position` order.
  - Each of these is rejected with `{ digest: "NEXT_HTTP_ERROR_FALLBACK;404" }`:
    - A's judge
    - A's team member
    - the non-member
    - B's organizer
  - `console.warn` is spied and silenced.
- Baseline: run it unmodified; all pass.
- Negative control (a scratch script in the session scratchpad):
  1. Record `shasum` for every file under `src/`.
  2. Set `trap` to restore `src/server/auth.ts` from a backup on exit.
  3. Use a node one-liner to replace `if (!hasEventRole(memberships, parsed.data, roles))` with `if (false)`.
  4. Run only this file. Expected: the 4 denial tests fail on their `rejects` assertion (the promise resolved), and the control still passes.
  5. Restore, then check that `git diff --exit-code -- src/` is empty and the hashes match.
  6. Re-run green.

  The commit body records the baseline, the mutation, the 4 failures, and the restore check, without claiming a RED.

- Check: same as Step 1.
- Commit: `test(integration): prove getManageEvent rejects non-organizers (#39) [plan 3/4]`.

### Step 4: CLAUDE.md (not test-first)

- Commands: add `npm run test:integration` (runs `tests/integration/**` against `TEST_DATABASE_URL` in a throwaway schema; each test starts clean) and remove it from "Planned". Add a short CI recipe, assuming the job has already exported `TEST_DATABASE_URL` and installed dependencies:

  ```sh
  DATABASE_URL_UNPOOLED="$TEST_DATABASE_URL" npm run db:generate
  npm run test:integration
  ```

- Testing strategy: drop "(planned)" from the integration tests and the factories. Add one line: only Clerk identity is stubbed.
- Lesson 2026-11-19: keep "shadcn/ui isn't installed" and "there is no CI"; remove "no integration tests".
- Check: read the diff; format:check; run the two-command recipe here with only `TEST_DATABASE_URL` exported.
- Commit: `docs(claude): document the integration test harness (#39) [plan 4/4]`.

## Verification (after Step 4)

- `npm run typecheck`, `npm run lint`, `npm test`, `npm run format:check`.
- `npm run test:integration` twice in a row: two different schemas, both dropped.
- The missing-variable run fails as in Step 1.
- External isolation check (read-only `psql`, before Step 1 and after the final run):
  - `integration_39_probe` exists.
  - Its `Event` row fingerprint (`md5(string_agg(id || name, ','))`) and per-table row counts are unchanged.
  - No `it_%` schemas remain.
- Browser (skill Step 6): skipped. No page or response changed.
- Merge-tree check against #69 (read-only, after the last commit): `git fetch origin chore/50-claude-md-modules`, then `git merge-tree --write-tree --name-only origin/chore/50-claude-md-modules HEAD`. Report each conflicting path and overlap, with no edits to #69 or its branch. The expected overlap is `CLAUDE.md`, because #69 moves "Testing strategy" into `docs/claude/testing-strategy.md`.
- Skill Step 7: ask before pushing. Push with `git push -u origin chore/39-postgres-integration`, so the #38 branch is never the push target. Open the PR with `gh pr create --base feat/38-domain-schema`. Never merge.
