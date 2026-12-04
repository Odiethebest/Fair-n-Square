# Plan: #40 Seed a demo event with `npm run db:seed`

Issue #40 · Branch `chore/40-demo-seed` from `main` at fc6fcf5 · Explore note: `docs/explore/40-demo-seed.md` (702377a).

## Context

Nothing seeds the database, so every page check starts from an event made by hand with one account, and Ziqi's HW5 run 3 left cases unchecked for lack of data. #41, #42, #43, #57, #59, #60, the E2E tests, and the video all need a realistic event. This plan adds a seed that rebuilds one demo event. That event has a valid rubric, 6 teams, 4 judges, k = 3 assignments, a mix of submitted and unsubmitted scores, one flat judge, one outlier, and two conflicts. The developer's own Clerk user ID gets every role in it.

## Decisions (approved by the user before planning)

- A second run **resets** the demo event: in one transaction it deletes the event with the fixed ID `cdemo0fair0n0square0event` (cascading to its rows) and creates it again. No other event is read or written.
- The developer's Clerk user ID comes from `SEED_USER_ID`. The user adds it to `.env`; Claude never reads or edits `.env`. After that, Claude runs `npm run db:seed` once against the user's Neon development branch.
- No new dependency. `prisma/seed.mts` runs under Node 26's built-in TypeScript support. Its only project import is the generated client, by relative path (`../src/generated/prisma/index.js`). The CLI connects with `@prisma/adapter-pg` over `DATABASE_URL_UNPOOLED`, the direct connection the Prisma CLI already uses.
- One file holds both the seed function and the CLI, with the CLI behind `if (import.meta.main)`. Without `allowImportingTsExtensions`, one `.mts` file can't import another in a way both `tsc` and Node accept, so splitting it would mean a tsconfig change.
- The seed is test-first, as one `[RED]` → `[GREEN]` pair against a no-op stub. It isn't `src/domain` or authorization, so the strict one-criterion-at-a-time cycle doesn't apply. Every test asserts that the seed wrote something, so no test passes against the stub. The GREEN commit also lists temporary mutations that each make a test fail.

## Demo data (from the explore note)

Rubric: Impact 30, Technical execution 30, Design 20, Presentation 20; scale 1–10; k = 3; status `JUDGING`. J0 is the developer (also the organizer and the one member of T1). J1–J3 are `user_demo_judge_1`–`3`, and T2–T6 each have one member, `user_demo_team_2`–`6`. Each cell is the judge's criterion scores and their weighted score. "–" means assigned but not submitted (no scores, no comment). "C" means a conflict (no assignment). An empty cell means not assigned.

| Team             | J0 (developer)     | J1                       | J2                   | J3 (flat)          |
| ---------------- | ------------------ | ------------------------ | -------------------- | ------------------ |
| T1 Lunchbox Labs | C, declared by J0  | 3,3,3,3 = 3.0 (outlier)  | 7,8,7,7 = 7.3        | 7,7,7,7 = 7.0      |
| T2 Green Commute | 8,9,7,8 = 8.1      | C, declared by organizer | 9,9,8,9 = 8.8        | 7,7,7,7 = 7.0      |
| T3 Quiet Hours   | 6,7,6,5 = 6.1      | 6,5,6,6 = 5.7            |                      | 7,7,7,7 = 7.0      |
| T4 Pantry Pal    | –                  | 7,7,6,7 = 6.8            | 9,10,9,9 = 9.3       |                    |
| T5 StudyBuddy    |                    | –                        | 8,7,7,8 = 7.5        | 7,7,7,7 = 7.0      |
| T6 Paper Trail   | –                  |                          | 8,7,8,8 = 7.7        | –                  |

Teams get a short description, a table number, and an `https://example.com/...` demo URL (display only; never fetched). Submitted assignments get a short comment and `submittedAt` a few minutes before `now`.

## Steps

### Step 0: commit this plan

Add a #40 row to `docs/plans/README.md` that links this plan and the explore note. Commit: `docs(plans): plan for #40`.

### Step 1: `[RED]` integration tests against a stub

- New `prisma/seed.mts` with only:
  - `DEMO_EVENT_ID`;
  - `seedDemoEvent(db: PrismaClient, options: { userId: string; now: Date }): Promise<{ eventId: string }>`, which returns `{ eventId: DEMO_EVENT_ID }` without writing anything, with a comment marking it as the RED stub.
- New `tests/integration/demo-seed.test.ts`. Reuse `testDb`, `signInAs`, the factories (`tests/factories.ts`), `validateEventDraft` and the `DEFAULT_*` constants (`src/domain/rubric.ts`), `weightedScore` (`src/domain/scoring.ts`), `listMyEvents`, and `getManageEvent` (`src/server/queries/events.ts`). The developer in tests is `user_seedtester`. The tests:
  1. **Rubric and shape.**
     - The event is `JUDGING`, k and the scale equal the domain defaults, and its name, settings, and criteria pass `validateEventDraft`.
     - There are at least 6 teams and exactly 4 JUDGE members.
     - Each team has exactly k assignments with distinct judges, and every assigned judge is a JUDGE member of the event.
  2. **Scores.**
     - There are both submitted and unsubmitted assignments.
     - A submitted assignment has exactly one integer score per criterion of this event, within the scale. An unsubmitted one has no scores and no comment.
     - Some judge has 3 or more submissions, all with the same weighted score (flat).
     - Some submitted weighted score differs from the mean of at least 2 other judges' submitted weighted scores on the same team by at least 0.3 × (scaleMax − scaleMin) (outlier).
  3. **Conflicts.** There is at least one conflict, and no conflict's judge–team pair has an assignment.
  4. **The developer.**
     - They hold exactly ORGANIZER, JUDGE, and TEAM. Every other member's user ID starts with `user_demo_`.
     - Their judge membership has at least one submitted and one unsubmitted assignment.
     - Signed in as them, `listMyEvents()` lists the demo event with roles `[ORGANIZER, JUDGE, TEAM]` and `canManage: true`.
     - `getManageEvent(DEMO_EVENT_ID)` resolves, which proves that the fixed ID passes `requireEventRole`.
  5. **Twice.** After two runs, each table's row count (Event, Criterion, EventMember, Team, Conflict, Assignment, Score, Invite) equals the count after one run, and the demo event exists once.
  6. **Reset.** Seed, set the demo to `CLOSED`, and delete a team. After seeding again, the event is `JUDGING` with 6 teams.
  7. **Other events.**
     - Before seeding, build an event with the factories. In it, `user_seedtester` is ORGANIZER, and it has another judge, a team, an assignment with a comment, and a conflict.
     - Snapshot that event with all its rows, then seed twice.
     - The snapshot is unchanged, and the demo event exists.
- Format the test with `npx prettier --write`. Run `npm run test:integration -- tests/integration/demo-seed.test.ts`: all 7 must fail on assertions, not on an import error. This also checks that importing the module under Vitest doesn't run the CLI (`import.meta.main` isn't true there). If it is, guard instead with `process.argv[1] === fileURLToPath(import.meta.url)`.
- Commit: `test(seed): [RED] the demo seed's data, roles, and re-runs (#40) [plan 1/3]`

### Step 2: `[GREEN]` the seed

- In `prisma/seed.mts`, replace the stub:
  - The demo data as typed constants: criteria, teams, judge keys, the assignment table above (`team → judge → scores | "pending"`), and the conflicts.
  - `seedDemoEvent` runs `db.$transaction(async (tx) => …, { timeout: 60_000 })`. Over Neon from a laptop it makes about 45 round trips, which could pass the 5-second default. Inside the transaction:
    1. `tx.event.deleteMany({ where: { id: DEMO_EVENT_ID } })`
    2. Create the event with its criteria.
    3. Create the teams, then the members (one organizer, four judges, six team members), then the conflicts.
    4. Create the assignments, each with its scores nested.
  - It returns a summary for the CLI (event ID; counts of teams, judges, assignments, and submitted).
- Tests aren't edited. All 7 pass, and the other integration files still pass.
- Temporary mutations, each restored before the commit (`git diff --exit-code prisma/`), all listed in the commit body:
  - Drop the delete → tests 5 and 6 fail (the fixed ID already exists).
  - Delete with `where: {}` → test 7 fails.
  - Give J3 one 8 on T2 → test 2's flat check fails.
  - Drop the developer's TEAM membership → test 4 fails.
- Commit: `feat(seed): [GREEN] seed the demo event (#40) [plan 2/3]`

### Step 3: `npm run db:seed`, env, and docs

- In `prisma/seed.mts`, add `main()` behind `if (import.meta.main)`:
  - Load `.env` with `await import("dotenv/config")`. Variables already set in the environment win, as with Prisma.
  - Parse `process.env` with Zod: `DATABASE_URL_UNPOOLED` non-empty, and `SEED_USER_ID` matching `/^user_[A-Za-z0-9]+$/` (a placeholder like `user_demo_judge_1` can't pass).
  - On failure, print which variable is missing or invalid, never its value, and exit with code 1.
  - Otherwise connect with `new PrismaClient({ adapter: new PrismaPg({ connectionString }) })`, call `seedDemoEvent` with `new Date()`, print the summary and `/events/<id>/manage` without the user ID, and disconnect in `finally`.
- `prisma.config.ts`: `migrations: { seed: "node prisma/seed.mts" }`.
- `package.json`: `"db:seed": "prisma db seed"`. It's a shared file, so the PR calls the line out for Yunhong.
- `.env.example`: `SEED_USER_ID="user_replace_me"`, with a comment saying it is your own Clerk user ID (Clerk Dashboard → Users) and that `npm run db:seed` gives it every role in the demo event.
- `CLAUDE.md`: move `npm run db:seed` from "Planned" to Commands, saying that it resets the demo event and touches nothing else.
- `README.md`: replace step 4's "planned" text with the command and what it creates, and add `SEED_USER_ID` to the env table.
- Check the CLI against local Postgres only, never Neon:
  - Create a second database `seed_check` on port 54329 and run `npx prisma migrate deploy` with `DATABASE_URL_UNPOOLED` pointing at it.
  - Run `SEED_USER_ID=user_localcheck npm run db:seed` twice. `psql` row counts must match after each run.
  - Run with `SEED_USER_ID=user_demo_judge_1`, then with an empty `SEED_USER_ID`. Each must exit 1 with a message that doesn't contain the value.
- Commit: `feat(seed): add npm run db:seed (#40) [plan 3/3]`

## Verification

- `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, and `npm run test:integration` (with `TEST_DATABASE_URL` pointing at the scratchpad Postgres) all pass, and `npm run build` succeeds, since it typechecks `prisma/seed.mts` too.
- Neon run (the user's go-ahead is given, once they say `SEED_USER_ID` is in `.env`):
  - Run `npm run db:seed` once.
  - The user opens `/events` and the demo's manage page, signed in as themself. Or, after their manual Clerk sign-in, Claude looks with the Playwright MCP.
- Stop the scratchpad Postgres.

## Wrap-up

- Push the branch and open the PR `chore(db): seed a demo event with npm run db:seed (#40)` with Yunhong as reviewer. The body has:
  - each acceptance criterion and the test that covers it;
  - the mutations;
  - the shared-file note (`package.json`);
  - the AI disclosure;
  - a placeholder for Yunhong's C.L.E.A.R. review.
- The user exports this session with `/export`, to `docs/sessions/2026-12-04-ziqi-issue-40.md`, in a follow-up PR as with #80.
