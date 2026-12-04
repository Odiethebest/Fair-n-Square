# Explore: #40 Seed a demo event with `npm run db:seed`

2026-12-04 · Explore phase (read-only) · Issue #40 · Branch `chore/40-demo-seed` from `main` at fc6fcf5

## Summary

Nothing seeds the database yet, so every page check starts from an empty event made by hand, and Ziqi's HW5 run 3 left cases unchecked for lack of data. Prisma 7 still has `prisma db seed`, which runs the command in `migrations.seed` of `prisma.config.ts`. Node 26 runs a TypeScript `.mts` file directly, and that file can import the generated client (`src/generated/prisma/index.js`, CommonJS) and `@prisma/adapter-pg`. So the seed needs no new dependency. The seed rebuilds one demo event with a fixed ID inside a transaction, so a second run resets it instead of duplicating it, and no other event is ever read or written.

## What ran on `main` at fc6fcf5

| Check                                  | Result                                                                                                                                  |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run typecheck`                    | Pass                                                                                                                                    |
| `npm run lint`, `npm run format:check` | Pass                                                                                                                                    |
| `npm test`                             | 7 files, 141 tests pass                                                                                                                 |
| `npm run test:integration`             | 6 files, 47 tests pass, against a throwaway Postgres 15 started in the session scratchpad (TCP only, port 54329) and stopped afterwards |
| Probe: `node probe.mts`                | A `.mts` file with type annotations imports `PrismaClient` and `Prisma` from `../src/generated/prisma/index.js` and `PrismaPg`; it runs |
| `npx prisma db seed --help`            | The command exists in Prisma 7.10.1 and takes its command from the config                                                               |

## What exists

- `prisma.config.ts` loads `dotenv/config` and sets only `schema` and `datasource.url` (`DATABASE_URL_UNPOOLED`). `@prisma/config`'s `MigrationsConfigShape` has `seed?: string`, "the command to run to seed the database".
- `package.json`: no `type` field, no `db:seed` script, no `tsx`. `@prisma/adapter-pg` is a dev dependency (the integration tests use it over TCP); `@prisma/adapter-neon` is the runtime adapter.
- `src/generated/prisma/` is the `prisma-client-js` output: `index.js` (CommonJS, `exports.PrismaClient = …`) and `index.d.ts`. Its `package.json` has an `exports` map, but a relative path to `index.js` doesn't go through it.
- `tsconfig.json` includes `**/*.mts` with `moduleResolution: "bundler"`, so a seed file is typechecked. Without `allowImportingTsExtensions`, one `.mts` file can't import another by its real extension, and Node can't resolve the `@/` alias or extensionless paths. A seed that runs under plain Node should be one file whose only project import is the generated client.
- `src/domain/rubric.ts` and `src/domain/scoring.ts` import nothing, but `event-list.ts` imports through `@/`. The defaults are k = 3 and scale 1–10.
- `src/server/auth.ts`: `requireEventRole` checks the event ID with Zod 4's `z.cuid()`, which is `/^[cC][0-9a-z]{6,}$/`. A fixed demo ID has to match, or the organizer gets a 404 on the manage page. `cdemo0fair0n0square0event` matches.
- `tests/factories.ts` has `createEvent`, `createTeam`, `createMember`, `createAssignment`, and `createConflict`; the last two check that the judge has role JUDGE. They are test code, so the seed doesn't use them.
- `tests/integration/setup.ts` empties every table before each test and stubs Clerk; `signInAs(userId)` makes `listMyEvents` and `getManageEvent` callable for a given user.
- The anomaly flags (#44, optional, Yunhong's) and the assignment algorithm (#43) don't exist yet, so the seed writes its assignments from a fixed table, and the tests check flat and outlier against the rules in `docs/claude/domain-rules.md`.
- Docs that mention the seed: CLAUDE.md lists `npm run db:seed` under "Planned"; README step 4 says it is planned and the env table has no seed variable.

## Demo design

Rubric: Impact 30, Technical execution 30, Design 20, Presentation 20; scale 1–10; k = 3; status `JUDGING`. Judges: J0 is the developer (`SEED_USER_ID`), J1–J3 are placeholders `user_demo_judge_1`–`3`. The developer is also the organizer and the one member of team T1. T2–T6 each have one placeholder member.

Each team has exactly one judge who isn't assigned. The table shows weighted scores of submitted assignments; "–" means assigned but not submitted (no scores), "C" means a conflict (no assignment), and an empty cell means not assigned:

| Team             | J0 (developer) | J1                | J2  | J3 (flat) |
| ---------------- | -------------- | ----------------- | --- | --------- |
| T1 Lunchbox Labs | C (by judge)   | 3.0 (the outlier) | 7.3 | 7.0       |
| T2 Green Commute | 8.1            | C (by organizer)  | 8.8 | 7.0       |
| T3 Quiet Hours   | 6.1            | 5.7               |     | 7.0       |
| T4 Pantry Pal    | –              | 6.8               | 9.3 |           |
| T5 StudyBuddy    |                | –                 | 7.5 | 7.0       |
| T6 Paper Trail   | –              |                   | 7.7 | –         |

Checked with a scratch script:

- Loads are 4, 4, 5, 5 (max − min = 1), and no team has a conflicted judge.
- Missing: 4 of 18 assignments. The developer has 2 submitted and 2 to score.
- Flat: J3 has 4 submissions, all 7.0. No other judge has 3 or more equal scores.
- Outlier (threshold 0.3 × 9 = 2.7): only J1 on T1, |3.0 − 7.15| = 4.15. The closest non-outlier is J2 on T1 at 2.30.
- Normalization changes the order. Raw means rank T4, T2, T6, T5, T3, T1. Normalized team scores rank T4, T2, T3, T5, T6, T1: Quiet Hours drew the strict judges and climbs from 5th to 3rd, and Paper Trail's only score came from the generous judge, so it drops from 3rd to 5th. This isn't an acceptance criterion, but it gives the video its example.

## What the acceptance criteria need

| AC                                       | Change                                                                                                     | How to check it                                                                                                                                             |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rubric, ≥ 6 teams, 4 judges, k = 3       | `prisma/seed.mts` exports `seedDemoEvent(db, { userId, now })`, which writes the table above               | `tests/integration/demo-seed.test.ts`: the rubric passes `validateEventDraft`; each team has k distinct JUDGE members; scores are within scale              |
| Submitted and not, flat, outlier         | Same                                                                                                       | The test computes weighted scores with `weightedScore` and finds a flat judge and an outlier by the rules' definitions                                      |
| A conflict with no assignment            | Same, with conflicts from both sources                                                                     | The test checks that no conflict pair has an assignment                                                                                                     |
| Developer's ID from an env var, 3 roles  | `SEED_USER_ID` in `.env.example`; the CLI part of `prisma/seed.mts` checks it with Zod and never prints it | The test: the developer has exactly ORGANIZER, JUDGE, and TEAM, every other user ID is a placeholder, and `listMyEvents` and `getManageEvent` work for them |
| Twice: no duplicates; other events alone | One transaction: delete the event with `DEMO_EVENT_ID` (cascading), then create it                         | The test seeds twice and compares row counts, and snapshots another event (with the developer as a member) before and after                                 |
| CLAUDE.md                                | Move `db:seed` out of "Planned"; README step 4 and the env table                                           | Read the diff                                                                                                                                               |

## Decisions (from the session)

- A second run **resets** the demo event: it deletes the event with the fixed ID and recreates it, so edits made inside the demo are lost and every other event is untouched (the user picked this over leaving an existing demo alone).
- The user will add `SEED_USER_ID` to `.env` and then let Claude run `npm run db:seed` once against their Neon development branch.
- No new dependency: the seed runs with Node 26's built-in TypeScript support, and the CLI connects with `@prisma/adapter-pg` over `DATABASE_URL_UNPOOLED`, the same direct connection the Prisma CLI uses.
