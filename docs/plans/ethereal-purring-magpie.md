# Plan: #61 Playwright with Clerk test sign-in, a CI job, and the organizer path

Issue #61 · Branch `test/61-playwright-e2e` (worktree `/private/tmp/fair-n-square-issue-42`, from `main` 661040b) · Explore note: `docs/explore/61-e2e.md`

## Context

The project needs an E2E test (the Project 3 rubric, and `test:e2e` is still "Planned" in CLAUDE.md). #61 is Ziqi's: Playwright with Clerk's testing helpers, a CI job, and the organizer's path: a `CLOSED` event with submitted scores, the organizer releases, and the results page shows the teams in ranked order. That path already works and has integration tests (#59). What's missing is the browser harness, a way for the app to run against a disposable Postgres (its only client today is Neon's WebSocket adapter), and Clerk sign-in without a password. #62 (Yunhong) adds the judge path on top of this harness.

## Decisions (Claude's, at Ziqi's request; recorded in commits and the PR)

1. **E2E target: a production build in CI with a Postgres service**, not the Vercel preview: no Deployment Protection bypass, no shared Neon `preview` branch between PRs, and no link to the job that holds `VERCEL_TOKEN`. The same setup runs on a laptop.
2. **`DATABASE_ADAPTER=pg`** makes `src/server/db.ts` use `PrismaPg` over TCP; unset means `PrismaNeon` as today; any other value throws. Nothing in Vercel sets it, so production keeps its code path. `@prisma/adapter-pg` (pinned 7.10.1, already in the lockfile) moves to `dependencies`.
3. **Clerk keys of their own:** the run reads `E2E_CLERK_PUBLISHABLE_KEY` and `E2E_CLERK_SECRET_KEY` and gives them to the server and to `@clerk/testing` under the usual names. The recommended setup is a separate Clerk application, because production still runs on the development instance's keys and a CI secret that can manage every real user is more than E2E needs.
4. **No password anywhere:** `clerk.signIn({ page, emailAddress })` signs in with a short-lived sign-in token. The user `E2E_ORGANIZER_EMAIL` is an `example.com` address with no password (not `+clerk_test`, which accepts the fixed code 424242), so the email is a repository variable, not a secret.
5. **Data per test:** sign in on the home page, read `window.Clerk.user.id`, create the test's own `CLOSED` event with the factories from `tests/factories.ts`, and delete it after the test. Retries start clean, and no Clerk Backend lookup is needed.
6. **Server:** Playwright's `webServer` runs `npm run build && npm run start -- --port 3100` with `DATABASE_URL=E2E_DATABASE_URL` and `DATABASE_ADAPTER=pg`, `reuseExistingServer: false`, so a running `npm run dev` on Neon is never the one tested.
7. **Artifacts:** `trace` and `video` off and `screenshot: "only-on-failure"`. CI uploads only the HTML report. A trace would hold Clerk's client cookie and the testing token, and Actions artifacts on this public repo can be downloaded by any signed-in GitHub user.
8. **Workflow:** a new `.github/workflows/e2e.yml` (name `E2E`), as #37 assigns, on every PR and every push to `main`. Fork PRs skip it (they get no secrets), so `ci.yml` stays secret-free. The Clerk values are only in the env of the step that runs the tests.

## Design

### Database adapter (`src/server/`)

- New `db-adapter.ts`: `databaseAdapter(env: Record<string, string | undefined>)` returns `new PrismaPg({ connectionString })` for `DATABASE_ADAPTER === "pg"` and `new PrismaNeon({ connectionString })` when it is unset. It throws on any other value (naming the variable, not the value) and when `DATABASE_URL` is missing (today's message). No side effects at import, so it unit-tests without a database.
- `db.ts`: `new PrismaClient({ adapter: databaseAdapter(process.env) })`; the rest is unchanged.

### Playwright harness

- Dev dependencies `@playwright/test` and `@clerk/testing` (approved 12/3, latest versions). Script `"test:e2e": "playwright test"`.
- `playwright.config.ts`: loads `.env` with `dotenv` (`quiet: true`; set variables win). Reads and checks `E2E_DATABASE_URL`, `E2E_CLERK_PUBLISHABLE_KEY`, `E2E_CLERK_SECRET_KEY`, `E2E_ORGANIZER_EMAIL`, and fails naming the missing ones. Sets `process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` to the E2E pair (the helpers read those names). `testDir: "e2e"`, `baseURL: http://localhost:3100`, `forbidOnly` and `retries: 1` in CI, `workers: 1`, a single `chromium` project (desktop Chrome; #62 adds a mobile one), `globalSetup`, `webServer` as in decision 6 with a 5-minute timeout, reporter `list` plus `html` (`open: "never"`).
- `e2e/global-setup.ts`: `clerkSetup({ dotenv: false })` (Testing Token into `process.env`, inherited by the workers), then `prisma migrate deploy` on `E2E_DATABASE_URL` through the local Prisma CLI with only the variables it needs, as `tests/integration/global-setup.ts` does.
- `e2e/support/db.ts`: a `PrismaClient` with `PrismaPg` on `E2E_DATABASE_URL`, for test setup only.
- `e2e/support/release-day.ts`: `createReleaseDay(db, organizerUserId)` builds the event through `createEvent`, `createMember`, `createTeam`, `createAssignment` (`tests/factories.ts`) plus `db.score.create`, and returns the event ID. Status `CLOSED`, the factories' default 60/40 criteria, each submitted review the same score on both criteria (so weighted = score, exact in floating point):
  - lenient judge: Aurora 10, Beacon 8 → z +1, −1;
  - strict judge: Comet 4, Delta 2 → z +1, −1;
  - Echo assigned to the lenient judge, not submitted → unranked.
  - Ranking: 1 Aurora, 2 Comet, 3 Beacon, 4 Delta (z ties broken by mean weighted score), then Echo unranked. By raw mean Beacon would be 2nd, so sorting by raw mean fails the test.
- `e2e/organizer-release.spec.ts`: go to `/`, `clerk.signIn({ page, emailAddress })`, read the user ID, create the event; open `/events/<id>/manage/results`; accept the confirmation dialog and press "Release results"; expect the URL to stay on the results page and "The results are released"; expect the table body rows, in order, to read `1 Aurora`, `2 Comet`, `3 Beacon`, `4 Delta`, `Unranked Echo`. `afterEach` deletes the event (cascades).
- `.gitignore`: `/playwright-report/`, `/test-results/`, `/blob-report/`. ESLint ignores the same folders.
- `.env.example`: the four `E2E_*` variables, with comments (an example.com user with no password; a Postgres used only for E2E).

### CI: `.github/workflows/e2e.yml`

- `on: pull_request` and `push` to `main`; `permissions: contents: read`; the same `concurrency` rule as `ci.yml`.
- One job, `organizer`, skipped for fork PRs; `postgres:17` service with database `fair_n_square_e2e`; job env `E2E_DATABASE_URL` (the throwaway service URL only).
- Steps: checkout (`persist-credentials: false`), setup-node 26 with the npm cache, `npm ci`, `db:generate` (with `DATABASE_URL_UNPOOLED` set to the service URL), `npx playwright install --with-deps chromium`, then "Run the E2E tests", whose own `env:` alone holds `E2E_CLERK_SECRET_KEY: ${{ secrets.E2E_CLERK_SECRET_KEY }}`, `E2E_CLERK_PUBLISHABLE_KEY: ${{ vars.E2E_CLERK_PUBLISHABLE_KEY }}`, and `E2E_ORGANIZER_EMAIL: ${{ vars.E2E_ORGANIZER_EMAIL }}`. Upload `playwright-report/` when not cancelled, 14 days.
- `.github/tests/e2e.test.mjs` (run by `test:hooks`, read as text like `deploy.test.mjs`): read-only permissions; checkout doesn't persist credentials; the fork-PR condition; `E2E_CLERK_SECRET_KEY` appears in exactly one step, the one that runs `npm run test:e2e`, and in no job or workflow `env:`; only `playwright-report` is uploaded (never `test-results`); and `playwright.config.ts` keeps `trace` and `video` off.

### Docs

CLAUDE.md (`test:e2e` out of "Planned"; the E2E workflow next to CI; `DATABASE_ADAPTER`), `docs/claude/testing-strategy.md` (the E2E line), `docs/claude/security.md` (E2E keys only in one step, a separate Clerk app, no traces in artifacts), `README.md` (testing, CI, setup), `docs/plans/README.md` (a row), and the explore note's Results.

## Steps (one commit each; `(#61)` and `[plan n/5]`)

0. `docs(e2e)`: the explore note, this plan, the index row.
1. **Adapter switch.** [RED] `src/server/db-adapter.test.ts` against a stub that always returns Neon: unset gives `@prisma/adapter-neon`, `pg` gives `@prisma/adapter-pg` (by `adapterName`), an unknown value throws naming `DATABASE_ADAPTER`, a missing `DATABASE_URL` throws. [GREEN] the function, `db.ts`, and `@prisma/adapter-pg` in `dependencies`.
2. **Harness:** dependencies, `test:e2e`, `playwright.config.ts`, `e2e/global-setup.ts`, `e2e/support/db.ts`, ignores, `.env.example`.
3. **Organizer spec:** `e2e/support/release-day.ts` and `e2e/organizer-release.spec.ts`. If the Clerk setup exists by then: run it, prove it can fail (rank by raw mean in `src/domain/event-ranking.ts` for one run), revert, and say so in the commit. Otherwise the commit says it hasn't run yet.
4. **CI:** [RED] `.github/tests/e2e.test.mjs` with no workflow yet. [GREEN] `.github/workflows/e2e.yml`.
5. **Docs** as listed, and the explore note's Results.

No review stops between RED and GREEN (Ziqi's 2026-12-05 decision).

## Human setup (Ziqi; needed for step 3's run and for the CI job to pass)

- A Clerk application for E2E (development instance), with one user, e.g. `e2e-organizer@example.com`, created through the Backend API with no password.
- GitHub: secret `E2E_CLERK_SECRET_KEY`; variables `E2E_CLERK_PUBLISHABLE_KEY` and `E2E_ORGANIZER_EMAIL`.
- In this worktree's `.env`: the same three plus `E2E_DATABASE_URL`. Claude starts the throwaway Postgres and gives the URL; Claude never reads `.env`.

## Verification

- Per step: the touched test file; `npm test` before each GREEN commit.
- Integration tests on a throwaway Postgres 15 in the scratchpad (started for the run, stopped after): `TEST_DATABASE_URL=… npm run test:integration` (it doesn't load `db.ts`, so this guards against regressions).
- `npm run build` twice with placeholder URLs and a dummy publishable key: once with `DATABASE_ADAPTER` unset, once with `pg`.
- With the human setup: `npm run test:e2e` passes locally, and fails on purpose once (step 3).
- Before done: `typecheck`, `lint`, `format:check`, `npm test`, `test:hooks`, `test:integration`, `test:coverage`, and the `security-reviewer` sub-agent on `git --no-pager diff origin/main...HEAD` (this touches `src/server`, `package.json`, and a workflow).
- After the push (only when Ziqi asks): the `E2E` job on the PR. It stays red until the GitHub secret and variables exist.
