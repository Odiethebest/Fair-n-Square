# Fair-n-Square

> Fair judging for hackathons, demo days, and class showcases: weighted rubrics, automatic judge assignment, and rankings that normalize each judge's scores, so a strict or lenient judge has less influence on the winner.

**[Live app](https://fair-n-square-ten.vercel.app)** · **[Demo video](https://www.youtube.com/watch?v=eIhgoV8AgU4)** (YouTube, 9 min 35 s) · **[Blog post](https://dev.to/odiethebest/two-people-one-ai-writer-what-held-up-when-we-built-fair-n-square-with-claude-code-25g4)** (DEV) · **[Final report](docs/p3-report/CS_6983_P3_Ziqi_Yang_Yunhong_Huang.pdf)** (PDF)

[![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind](https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma)](https://www.prisma.io/)
[![Neon Postgres](https://img.shields.io/badge/Postgres-Neon-4169E1?logo=postgresql&logoColor=white)](https://neon.com/)
[![Clerk](https://img.shields.io/badge/Clerk-7-6C47FF?logo=clerk&logoColor=white)](https://clerk.com/)
[![Vitest](https://img.shields.io/badge/Vitest-5-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev/)

---

## Table of Contents

- [Overview](#overview)
- [How Scoring Works](#how-scoring-works)
- [Architecture](#architecture)
- [Repository Layout](#repository-layout)
- [Routes](#routes)
- [Quickstart](#quickstart)
- [Testing](#testing)
- [CI/CD and Security](#cicd-and-security)
- [Working with Claude Code](#working-with-claude-code)
- [Project Status](#project-status)
- [Documentation](#documentation)
- [Team](#team)
- [License](#license)

---

## Overview

Hackathons and demo days ask a few judges to score dozens of teams in an hour or two. Assignments are made by hand, so some teams see four judges and others see one, and a judge can end up scoring a coworker's team. Judges also grade on different scales: one judge's 6 is another's 9, so a team that draws strict judges can lose to a weaker project. Awards wait on a spreadsheet tally, and the judges' notes rarely reach the teams.

Fair-n-Square is built for organizers running events with 10 to 60 teams, for judges who score on their phones, and for teams who want their results and feedback.

| For        | Fair-n-Square lets them                                                                                | Status                                                                                                                              |
| ---------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| Organizers | Create an event with a weighted rubric (weights sum to 100) and an integer score scale                 | Done                                                                                                                                |
| Organizers | Open judging, close it, reopen it, and release the results; the rubric locks once judging opens        | Done                                                                                                                                |
| Organizers | Add teams and share invite links for judges and teams                                                  | Done                                                                                                                                |
| Judges     | Declare conflicts of interest, so they're never assigned a team they shouldn't score                   | Done ([#45](https://github.com/Odiethebest/Fair-n-Square/issues/45))                                                                |
| Organizers | Assign judges automatically: exactly _k_ judges per team, never a conflicted judge, load spread evenly | Done                                                                                                                                |
| Judges     | See their assigned teams and score them with a quick rubric form on a phone                            | Done                                                                                                                                |
| Organizers | Watch a live progress board that flags missing, flat, and outlier scores                               | Done ([#44](https://github.com/Odiethebest/Fair-n-Square/issues/44), [#46](https://github.com/Odiethebest/Fair-n-Square/issues/46)) |
| Organizers | Get a ranking that normalizes each judge's scores, then release it                                     | Done                                                                                                                                |
| Teams      | Add project details, then see their scores and the judges' comments after release                      | Done ([#47](https://github.com/Odiethebest/Fair-n-Square/issues/47), [#60](https://github.com/Odiethebest/Fair-n-Square/issues/60)) |

**Live app:** <https://fair-n-square-ten.vercel.app>, deployed from `main` (see [Deploys](#deploys)). It uses Clerk's development instance for now.

Out of scope: registration, ticketing, team formation, payments, and video streaming. The full requirements are in [docs/prd.md](docs/prd.md).

---

## How Scoring Works

The rules live as pure, tested functions in [`src/domain/scoring.ts`](src/domain/scoring.ts).

1. **Weighted score.** Each judge's score for a team is Σ(weight × criterion score) / 100, on the event's scale.
2. **Normalize per judge.** For each judge, every weighted score becomes a z-score: (score − that judge's mean) / that judge's population standard deviation, over the judge's submitted scores. If all of a judge's scores are equal, all of their z-scores are 0.
3. **Team score.** A team's score is the mean z-score over its submitted assignments. A team with no submissions is unranked.
4. **Rank.** Team score descending. Ties go to the higher mean weighted score; teams still tied share a rank (1, 1, 3). Scores within 1e-9 count as equal.

Why it matters: a strict judge and a lenient judge whose scores differ only by a constant shift or a positive scale produce the same z-scores. Agreeing on the order alone isn't enough.

| Team | Strict judge |     z | Lenient judge |     z |
| ---- | -----------: | ----: | ------------: | ----: |
| A    |            4 | −1.22 |             7 | −1.22 |
| B    |            5 |  0.00 |             8 |  0.00 |
| C    |            6 | +1.22 |             9 | +1.22 |

A property test checks the general rule: adding a constant to every score from one judge, or multiplying them all by a positive constant, leaves every team's score unchanged.

**Limits.** Normalizing reduces the effect of strict and lenient judges; it doesn't remove the luck of the draw. A z-score compares a team only with the other teams the same judge saw, so a team scored alongside strong teams is ranked lower than it deserves. In a simulation with 20 teams, 10 judges, three judges per team, and noise-free scores, the best team won in only about three quarters of random assignments. The method works best when each judge scores about six teams or more; with three per judge, a plain average ranked teams slightly better.

An event moves through four states. The rubric can change only in `DRAFT`, judges can edit their scores only while the event is `JUDGING`, and nobody but the organizers sees results before `RELEASED`.

```mermaid
stateDiagram-v2
    direction LR
    [*] --> DRAFT
    DRAFT --> JUDGING: open
    JUDGING --> CLOSED: close
    CLOSED --> JUDGING: reopen
    CLOSED --> RELEASED: release
```

---

## Architecture

```mermaid
flowchart LR
    user["Browser<br/>organizers, judges on phones, teams"]

    subgraph vercel["Next.js 16 on Vercel"]
        direction TB
        proxy["src/proxy.ts<br/>clerkMiddleware()"]
        app["src/app<br/>routes, Server Components, Server Actions"]
        server["src/server<br/>authenticate → authorize → validate (Zod)<br/>→ domain → Prisma → DTO"]
        domain["src/domain<br/>pure rules: rubric, status, invites,<br/>assignment, scoring, normalization,<br/>ranking, access"]
        proxy --> app --> server --> domain
    end

    clerk["Clerk<br/>sign-in and sessions"]
    neon[("Neon Postgres<br/>Prisma 7")]
    gha["GitHub Actions<br/>ci.yml, e2e.yml, codeql.yml,<br/>ai-review.yml, deploy.yml"]

    user -->|HTTPS| proxy
    user -->|hosted sign-in| clerk
    server -->|session check| clerk
    server -->|"pooled connection<br/>(@prisma/adapter-neon)"| neon
    gha -->|"prebuilt preview and production deploys"| vercel
    gha -->|prisma migrate deploy| neon
```

Dependencies point one way: `src/app` → `src/server` → `src/domain`.

- **`src/domain/`**: pure TypeScript business rules. No imports from Next.js, Prisma, Clerk, or `src/server`, and no `Date.now()` or `Math.random()`: time and seeds are passed in, so every rule can be built test-first and property-tested.
- **`src/server/`**: the only code that touches the database. Every action and query runs in the same order: authenticate, authorize the event role with `requireEventRole`, validate with Zod, call the domain, read or write with Prisma, return a DTO.
- **`src/app/`**: routes and UI. Server Components load data through `src/server/queries`; Client Components are used only where interaction needs them.
- **`src/lib/`**: dependency-free helpers shared by config and app code, such as the security-header builder.

Key decisions:

1. **One full-stack Next.js app on Vercel**, with no separate API server: one deploy target and a preview per PR.
2. **Clerk handles identity only.** Roles live per event in our database (`EventMember`), so one person can organize one event and judge another, and authorization can be tested without Clerk.
3. **Live progress by polling** about every 5 seconds: a few seconds of delay is fine for judging.
4. **Expected failures are values** (`{ ok: false, error }`); code throws only for programmer errors.

```text
Fair-n-Square
├── src/
│   ├── app/                 # routes and UI (App Router)
│   ├── server/              # auth, actions, queries, validation, db client
│   ├── domain/              # pure business rules, with unit and property tests
│   ├── lib/                 # dependency-free helpers (security headers)
│   ├── generated/prisma/    # generated Prisma client (gitignored)
│   └── proxy.ts             # Next.js 16 middleware: clerkMiddleware()
├── prisma/
│   ├── schema.prisma
│   └── migrations/          # includes hand-written CHECK constraints
├── tests/                   # integration tests and factories
├── e2e/                     # Playwright end-to-end tests (playwright.config.ts at the root)
├── docs/                    # requirements, plans, sprints, homework evidence
├── .github/                 # workflows, and tests of the workflows (.github/tests/)
├── .githooks/               # the gitleaks pre-commit hook
├── .claude/                 # Claude Code settings, hooks, skills, and the security-reviewer agent
├── CLAUDE.md                # project rules for Claude Code
└── .mcp.json                # MCP servers
```

---

## Repository Layout

| Path          | Purpose                                                                                                                                                                            |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/`    | Pages, layouts, and Server Actions wiring                                                                                                                                          |
| `src/server/` | `auth.ts` (`requireUser`, `requireEventRole`), `actions/`, `queries/`, `validation/` (Zod parsers), `db.ts`                                                                        |
| `src/domain/` | Rubric validation, status transitions, invites and joining, judge assignment, score submission and locking, scoring and ranking, event access, event list, team results visibility |
| `src/lib/`    | CSP, `frame-ancestors`, and `Referrer-Policy` builder used by `next.config.ts`                                                                                                     |
| `prisma/`     | Schema and migrations: Event, Criterion, EventMember, Team, Invite, Conflict, Assignment, Score                                                                                    |
| `tests/`      | Postgres integration tests and test-data factories                                                                                                                                 |
| `e2e/`        | Playwright end-to-end tests, their global setup, and the data each test builds and deletes                                                                                         |
| `docs/`       | Product requirements, CLAUDE.md modules, explore notes, plans, sprints, session exports, HW4 and HW5                                                                               |
| `.github/`    | The CI, E2E, CodeQL, AI review, and deploy workflows, and the tests in `.github/tests/` that check the AI review, deploy, and E2E workflows                                        |
| `.githooks/`  | The gitleaks pre-commit hook (see [Secret scanning before commit](#6-secret-scanning-before-commit))                                                                               |
| `.claude/`    | Permission rules, hooks, the project skills, and the security-reviewer sub-agent                                                                                                   |

---

## Routes

| Route                                                         | Who                                                                        | Status                                                                                                      |
| ------------------------------------------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `/`                                                           | Everyone                                                                   | Done                                                                                                        |
| `/events`                                                     | Events I belong to, in any role                                            | Done                                                                                                        |
| `/events/new`                                                 | Any signed-in user: create an event with a rubric                          | Done                                                                                                        |
| `/events/[eventId]/manage`                                    | Organizer: summary, rubric, and status changes                             | Done                                                                                                        |
| `/events/[eventId]/manage/progress`                           | Organizer: live progress board with anomaly flags, polling every 5 seconds | Done ([#46](https://github.com/Odiethebest/Fair-n-Square/issues/46))                                        |
| `/events/[eventId]/manage/invites`                            | Organizer: add teams, create and revoke invite links                       | Done                                                                                                        |
| `/events/[eventId]/manage/assignments`                        | Organizer: assign judges and see each team's judges                        | Done                                                                                                        |
| `/events/[eventId]/manage/results`                            | Organizer: the normalized ranking, and release                             | Done                                                                                                        |
| `/events/[eventId]/manage/conflicts`                          | Organizer: declare and remove any judge's conflicts                        | Done ([#45](https://github.com/Odiethebest/Fair-n-Square/issues/45))                                        |
| `/events/[eventId]/judge/conflicts`                           | Judge: every team's name; declare own conflicts                            | Done ([#45](https://github.com/Odiethebest/Fair-n-Square/issues/45))                                        |
| `/events/[eventId]/judge`, `/events/[eventId]/judge/[teamId]` | Judge: assigned teams and the scoring form                                 | Done                                                                                                        |
| `/events/[eventId]/team`                                      | Team: project details and released results                                 | Done; details editable until judging closes ([#47](https://github.com/Odiethebest/Fair-n-Square/issues/47)) |
| `/join/[token]`                                               | Any signed-in user with a valid link: join the event                       | Done                                                                                                        |
| `/api/events/[eventId]/progress`                              | Organizer-only JSON for the polling progress board                         | Done ([#46](https://github.com/Odiethebest/Fair-n-Square/issues/46))                                        |

---

## Quickstart

### Prerequisites

- Node.js 20.19+, 22.12+, or 24+ (the range Prisma 7 supports; CI and deploys use Node 26) and npm
- A [Neon](https://neon.com/) Postgres database, with both its pooled and direct connection strings
- A [Clerk](https://clerk.com/) development instance
- For integration and E2E tests only: any plain Postgres
- For E2E tests only: a Clerk development instance kept for tests, with one test user (see [E2E](#e2e))

### 1. Clone and install

```bash
git clone https://github.com/Odiethebest/Fair-n-Square.git
cd Fair-n-Square
npm ci
```

### 2. Configure the environment

```bash
cp .env.example .env
```

| Variable                            | Used by                                                                              | Where to get it                                           |
| ----------------------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------- |
| `DATABASE_URL`                      | The app at runtime (pooled, through `@prisma/adapter-neon`)                          | Neon: the connection string whose host contains `-pooler` |
| `DATABASE_URL_UNPOOLED`             | The Prisma CLI, for migrations                                                       | Neon: the direct connection string                        |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | The browser and the server                                                           | Clerk Dashboard → API keys                                |
| `CLERK_SECRET_KEY`                  | The server only                                                                      | Clerk Dashboard → API keys                                |
| `SEED_USER_ID`                      | `npm run db:seed` only                                                               | Clerk Dashboard → Users: your own user ID (`user_…`)      |
| `TEST_DATABASE_URL`                 | `npm run test:integration` and `npm run test:coverage` only; export it in your shell | Any plain Postgres used only for tests                    |
| `E2E_DATABASE_URL`                  | `npm run test:e2e` only: the app under test and the tests' data                      | Any plain Postgres used only for E2E tests                |
| `E2E_CLERK_PUBLISHABLE_KEY`         | `npm run test:e2e` only, in place of the app's Clerk keys                            | The E2E Clerk instance → API keys                         |
| `E2E_CLERK_SECRET_KEY`              | `npm run test:e2e` only                                                              | The E2E Clerk instance → API keys                         |
| `E2E_ORGANIZER_EMAIL`               | `npm run test:e2e` only                                                              | The E2E test user's email (see [E2E](#e2e))               |

Only `NEXT_PUBLIC_*` variables reach the browser, so no secret ever gets that prefix.

### 3. Generate the Prisma client and apply the migrations

```bash
npm run db:generate          # writes the client to src/generated/prisma (gitignored, no postinstall hook)
npx prisma migrate deploy    # applies the committed migrations to DATABASE_URL_UNPOOLED
```

Run `npm run db:generate` again after every pull that changes `prisma/schema.prisma`. To change the schema, create a migration with `npm run db:migrate -- --name <name>`.

### 4. Seed a demo event

Put your own Clerk user ID in `SEED_USER_ID` (Clerk Dashboard → Users), then:

```bash
npm run db:seed              # rebuilds the demo event; touches no other event
```

The seed (`prisma/seed.mts`) creates "Fair-n-Square Demo Day" in `JUDGING`: a four-criterion rubric, 6 teams, 4 judges, and 3 judges per team. Some scores are submitted and some aren't, one judge gave the same score to every team they scored (flat), one score is an outlier, and two judge–team pairs are conflicts. Your user is the organizer, one of the judges, and the member of one team, so one account can check every role's pages. Everyone else is a made-up `user_demo_…` ID. Running it again deletes the demo event, with any changes you made inside it, and creates it fresh.

### 5. Start the dev server

```bash
npm run dev                  # http://localhost:3000
```

### 6. Secret scanning before commit

A versioned pre-commit hook, [`.githooks/pre-commit`](.githooks/pre-commit), runs [gitleaks](https://github.com/gitleaks/gitleaks) on your staged changes and blocks the commit if it finds a secret-shaped string. Turn it on once per clone:

```bash
brew install gitleaks                  # or another install from the gitleaks releases page
git config core.hooksPath .githooks
```

The hook also blocks a commit when gitleaks isn't installed, so a clone with the hook turned on is never silently unscanned. To turn it off, run `git config --unset core.hooksPath`. CI scans the whole history with gitleaks either way.

gitleaks' default rules miss two of this project's secrets, so [`.gitleaks.toml`](.gitleaks.toml) adds a rule for each: a Postgres URL with a password (Neon's `DATABASE_URL`), and a Claude OAuth token (`sk-ant-oat01-…`, the AI review's `CLAUDE_CODE_OAUTH_TOKEN`). The hook and CI both load it ([#105](https://github.com/Odiethebest/Fair-n-Square/issues/105)).

---

## Testing

| Command                      | What it runs                                                                                                                                                                                                                                                                           | Needs               |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| `npm test`                   | Unit tests in `src/**/*.test.ts`: domain rules with fast-check properties, form validation, security headers; and the E2E key check in `e2e/support/`                                                                                                                                  | Nothing             |
| `npm test -- <path>`         | One test file                                                                                                                                                                                                                                                                          | Nothing             |
| `npx vitest run -t "<name>"` | Tests whose name matches                                                                                                                                                                                                                                                               | Nothing             |
| `npm run test:watch`         | Vitest in watch mode                                                                                                                                                                                                                                                                   | Nothing             |
| `npm run test:integration`   | Server actions and queries in `tests/integration/` against a real Postgres. Each run creates and drops its own schema, each test starts from an empty database, and only Clerk identity is stubbed                                                                                     | `TEST_DATABASE_URL` |
| `npm run test:coverage`      | Unit and integration tests in one run, with line coverage of `src/domain`, `src/server`, and `src/lib`; fails below 70%. HTML report in `coverage/`                                                                                                                                    | `TEST_DATABASE_URL` |
| `npm run test:e2e`           | Playwright tests in `e2e/` in Chromium, against a production build on port 3100 that uses `E2E_DATABASE_URL`, signed in with Clerk's testing helpers. HTML report in `playwright-report/`                                                                                              | The `E2E_*` values  |
| `npm run test:mutation`      | Stryker mutation testing of `src/domain` with the unit tests; fails below an 80% mutation score. HTML report in `reports/mutation/`                                                                                                                                                    | Nothing             |
| `npm run test:hooks`         | The Claude Code hooks in `.claude/hooks/`, run with `node:test` against temp git repos; the sub-agent definitions in `.claude/agents/`; the AI review workflow's tool rules and token guard; the deploy workflow's token scope; and the E2E workflow's secret scope (`.github/tests/`) | Git, Bash, jq       |
| `npm run typecheck`          | `next typegen`, then `tsc --noEmit`                                                                                                                                                                                                                                                    | Nothing             |
| `npm run lint`               | ESLint                                                                                                                                                                                                                                                                                 | Nothing             |
| `npm run format:check`       | Prettier                                                                                                                                                                                                                                                                               | Nothing             |
| `npm run format`             | Prettier, rewriting files in place                                                                                                                                                                                                                                                     | Nothing             |
| `npm run build`              | The production build (`next build`), as the E2E tests run it. Deploys build with `vercel build` instead. Needs the generated client, and `DATABASE_URL` set (the build never connects)                                                                                                 | `.env`              |

Business rules in `src/domain` and the authorization rules are built strictly test-first, one acceptance criterion at a time, with `[RED]`, `[GREEN]`, and `[REFACTOR]` commits.

**Coverage scope:** `npm run test:coverage` runs the unit and integration tests together and measures `src/domain`, `src/server`, and `src/lib`. The UI in `src/app` is left to the end-to-end tests, and the generated Prisma client (`src/generated`) is outside the measured folders. CI fails below 70% line coverage and uploads the HTML report as the `coverage-report` artifact ([#63](https://github.com/Odiethebest/Fair-n-Square/issues/63)); the aim for `src/domain` is 90% or more.

**End-to-end tests:** three Playwright specs, one per role, run in the `E2E` job (see [E2E](#e2e)). In the organizer's path ([#61](https://github.com/Odiethebest/Fair-n-Square/issues/61)), an organizer releases a closed event and sees the teams in normalized order, with data where the raw mean would order them differently. The judge's path ([#62](https://github.com/Odiethebest/Fair-n-Square/issues/62)) runs at 375 px: a judge scores one of two assigned teams, and only that team turns "Submitted" in their list. In the team's path ([#128](https://github.com/Odiethebest/Fair-n-Square/issues/128)), also at 375 px, a team member sees the normalized ranking with their team marked, their per-criterion averages, and only their comments after release, and only their details before it; no judge ID appears in the page. No page may scroll sideways. The organizer's and the judge's specs first passed on 2026-12-06, once the Clerk test application existed. Each was also shown to fail when its rule breaks: sorting the ranking by raw mean weighted score fails the organizer spec on the rank column, and not saving `submittedAt` fails the judge spec on "Submitted". The team spec first passed on 2026-12-06 too (PR #130), and ranking team results by raw mean fails it on row #2.

**Mutation testing:** `npm run test:mutation` runs [Stryker](https://stryker-mutator.io/) on `src/domain` ([#66](https://github.com/Odiethebest/Fair-n-Square/issues/66)). It changes the domain code one small edit at a time and checks that some unit test fails on each change. The score was 95.91% on 2027-01-02 (95.04% when it was introduced on 2026-12-06), against a target of 80%. The mutants that survive and why they're accepted are in [docs/explore/66-stryker.md](docs/explore/66-stryker.md). It runs locally in about 10 seconds and isn't in CI yet.

---

## CI/CD and Security

Every pull request from this repo goes through these GitHub Actions gates:

| Gate                                                                       | Issue                                                           | Status |
| -------------------------------------------------------------------------- | --------------------------------------------------------------- | ------ |
| Format, lint, typecheck, unit tests, hook tests, and `npm audit`           | [#53](https://github.com/Odiethebest/Fair-n-Square/issues/53)   | Done   |
| Integration tests against a Postgres service                               | [#53](https://github.com/Odiethebest/Fair-n-Square/issues/53)   | Done   |
| Coverage of at least 70%                                                   | [#63](https://github.com/Odiethebest/Fair-n-Square/issues/63)   | Done   |
| Playwright end-to-end tests: the organizer's path                          | [#61](https://github.com/Odiethebest/Fair-n-Square/issues/61)   | Done   |
| Playwright end-to-end tests: the judge's path on a phone                   | [#62](https://github.com/Odiethebest/Fair-n-Square/issues/62)   | Done   |
| Playwright end-to-end tests: the team's path on a phone                    | [#128](https://github.com/Odiethebest/Fair-n-Square/issues/128) | Done   |
| AI review of every PR with `claude-code-action`                            | [#56](https://github.com/Odiethebest/Fair-n-Square/issues/56)   | Done   |
| Secret scanning (gitleaks) and CodeQL                                      | [#58](https://github.com/Odiethebest/Fair-n-Square/issues/58)   | Done   |
| Vercel preview per PR; production deploys only from `main` after CI passes | [#55](https://github.com/Odiethebest/Fair-n-Square/issues/55)   | Done   |

### CI

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every pull request and every push to `main`, with one job per check so a PR shows which one failed:

| Job           | Runs                                                                                                                                                                                                                   |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `format`      | `npm run format:check`                                                                                                                                                                                                 |
| `lint`        | `npm run lint`                                                                                                                                                                                                         |
| `typecheck`   | `npm run db:generate` (placeholder database URL, never connected), then `npm run typecheck`                                                                                                                            |
| `unit`        | `npm test`                                                                                                                                                                                                             |
| `hooks`       | `npm run test:hooks`                                                                                                                                                                                                   |
| `integration` | `npm run test:integration` against a `postgres:17` service container                                                                                                                                                   |
| `coverage`    | `npm run test:coverage` against a `postgres:17` service container; fails below 70% lines and uploads the `coverage-report` artifact                                                                                    |
| `audit`       | `npm audit --audit-level=high`                                                                                                                                                                                         |
| `secrets`     | gitleaks (pinned release, checksum-verified) over the whole git history, with findings redacted and the extra rules in `.gitleaks.toml`; then a check that those rules, and a default rule, still catch random samples |

CodeQL runs in its own workflow, [`.github/workflows/codeql.yml`](.github/workflows/codeql.yml), with the `security-extended` queries, on every PR, every push to `main`, and every Monday. Alerts appear under Security → Code scanning.

- **No secrets.** Every job installs with `npm ci` from the lockfile, caches npm, and reads only the repo's contents.
- **Production waits for it.** `deploy.yml` deploys production only after `CI` succeeds on a push to `main`, so runs on `main` are never cancelled; a newer push cancels an older PR run.
- **The `effect` override.** Prisma 7.10.1 pins `effect@3.20.0`, which has a high advisory ([GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw)). `package.json` overrides it to the first patched version, 3.22.1, so the audit passes without downgrading Prisma. Drop the override once Prisma ships a fixed `@prisma/config`.

### E2E

[`.github/workflows/e2e.yml`](.github/workflows/e2e.yml) (workflow `E2E`, [#61](https://github.com/Odiethebest/Fair-n-Square/issues/61)) runs `npm run test:e2e` on every pull request from this repo and every push to `main`. Fork PRs skip it, because they get no secrets.

- **What runs.** A `postgres:17` service holds the E2E database. Playwright builds the app, starts it with `DATABASE_ADAPTER=pg` (Prisma's `pg` adapter over TCP, since Neon's adapter needs Neon; production leaves it unset), migrates the database, and fetches a Clerk Testing Token. Each test signs in with a short-lived sign-in token, builds its own event, and deletes it afterwards.
- **No password anywhere.** The test user has an `example.com` address and no password, and `clerk.signIn({ emailAddress })` signs in with a ticket made with the secret key. It isn't a `+clerk_test` address, which a development instance lets anyone sign in to with a fixed code.
- **A Clerk instance of its own.** Production still runs on the Clerk development instance's keys, and a secret key can manage every user of its instance. So the E2E tests use a separate Clerk application: `E2E_CLERK_SECRET_KEY` (a repository secret) can touch only the test user. Locally, `npm run test:e2e` refuses E2E keys that equal the app's keys in `.env` or aren't a development instance's (`pk_test_`, `sk_test_`). It and the variables `E2E_CLERK_PUBLISHABLE_KEY` and `E2E_ORGANIZER_EMAIL` are only in the env of the step that runs the tests.
- **No traces.** Traces and videos are off, because a trace records Clerk's cookies and the testing token, and Actions artifacts on a public repo can be downloaded by any signed-in GitHub user. CI writes no HTML report, because it records `@clerk/testing`'s request URLs, which carry the test instance's tokens. When the job fails, it uploads only the PNG screenshots as `e2e-failure-screenshots`, kept 3 days. Local runs still write `playwright-report/`.
- [`.github/tests/e2e.test.mjs`](.github/tests/e2e.test.mjs) checks all of this under `npm run test:hooks`.

To run it locally: put the four `E2E_*` values in `.env`, run `npx playwright install chromium` once, then `npm run test:e2e`. To set up the Clerk side, create a Clerk application for tests, then create the user through the Backend API with its secret key, with `skip_password_requirement` set and no password.

### AI review

[`.github/workflows/ai-review.yml`](.github/workflows/ai-review.yml) runs [`claude-code-action`](https://github.com/anthropics/claude-code-action) each time a PR from this repo is opened or updated, and posts one C.L.E.A.R. review on it as a PR review from `github-actions[bot]`.

- **Two jobs.** `review` has a token that can only read.
  - A first step writes the PR, the issues it closes or names, the diff (one patch per file), and the list of tracked files into `.ai-review/`.
  - Claude then runs in the `default` permission mode with one tool, Read, inside the checkout. So it can't run commands, edit files, or post anything. It returns the review as structured output.
  - A last step checks the review for tokens.
  - `post` holds the workflow's only write permission (`pull-requests: write`), runs no Claude, and posts the review under a fixed header that names the reviewed commit.
- **Advice, not a gate.** The review follows [docs/claude/clear-review.md](docs/claude/clear-review.md) and the security rules, and ends with what it checked and what it didn't (it runs no tests or builds). Findings never fail the job; it fails only when no review comes back or the token check refuses it. It isn't the partner's independent review or a sign-off, so it shouldn't become a required check.
- **Cost.** Each run uses the Claude subscription behind `CLAUDE_CODE_OAUTH_TOKEN` (made with `claude setup-token`). A newer push cancels a review that's still running.
- **Pinned.** The action is pinned to the commit of `v1.0.295`. Update it in a reviewed PR.
- **What Claude can reach** ([#110](https://github.com/Odiethebest/Fair-n-Square/issues/110)). Before #110, Claude's commands could print `CLAUDE_CODE_OAUTH_TOKEN` and the job's GitHub token, which the action writes into `.git/config`. Now:
  - `--tools Read` leaves Claude no shell, so no command can print the environment, search the checkout, or run the PR's code. Deny rules, which win over any allow, repeat that for `Bash`, `Monitor`, and `Task`.
  - Read is denied for `.git/`, `/proc`, the runner's temp folder, and the home config folders. Reads outside the checkout are denied anyway, because nobody can approve one.
  - `--setting-sources user` keeps `main`'s `.claude/settings.json` (its allow rules and hooks) and `.mcp.json` out of the session.
  - `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1` stays on as a second layer.
  - The check step first fails unless the session's init message shows that Claude had only Read, with no MCP servers. Then it refuses a review that contains an Anthropic or GitHub token shape. It reads the review from the action's execution file, not from `env:`, so a refused review appears in no log. Only a review that passes becomes the job output, and GitHub also drops any output that holds a secret's exact value.
  - `npm run test:hooks` checks the settings and runs the three step scripts. The [explore note](docs/explore/110-ai-review-secrets.md) has the probes behind each rule.
- **What's left.** Only people with write access can start a run, and they can change the workflow in their own PR, so write access is still the boundary. An encoded token would pass both GitHub's check and the token check; what keeps the values away from Claude is having only Read. The review can't search the code, so it may miss context outside the diff. If the token check ever refuses a review, or GitHub drops one as containing a secret, replace `CLAUDE_CODE_OAUTH_TOKEN` with a new token (`claude setup-token`, then `gh secret set CLAUDE_CODE_OAUTH_TOKEN`) and revoke the old one.

### Deploys

[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) builds every deploy in GitHub Actions with the Vercel CLI (`vercel pull`, `vercel build`, `vercel deploy --prebuilt`). Vercel's own Git deploys are off ([`vercel.json`](vercel.json)), so nothing else deploys.

- **Previews:** every PR from this repo gets one, and the PR links it as "View deployment". Previews use a shared Neon `preview` branch, and the job runs `prisma migrate deploy` against it first, so a PR with a migration still gets a working preview. If a PR's migration changes after it was applied there, reset the `preview` branch from its parent in Neon.
- **Production:** when the `CI` workflow passes on a push to `main`, and only if that commit is still the tip of `main`. The job builds, runs `prisma migrate deploy` against the production database, then deploys. A migration must still work with the version already running. There is no manual production deploy ([#105](https://github.com/Odiethebest/Fair-n-Square/issues/105) removed the one that bootstrapped it). To redeploy, re-run the latest `Deploy` run on `main`; it still deploys only if that commit is the tip of `main`.
- **A new Vercel project's first deployment is always production,** whatever the flags, and a deleted deployment doesn't count. That is how this workflow's first preview run ([#86](https://github.com/Odiethebest/Fair-n-Square/pull/86)) went to production. If the project is ever recreated, make its first deployment a production run from `main` (re-run the latest `Deploy` run on `main`) before any PR's preview runs.
- **Placeholder URLs at build time:** `prisma generate` and `next build` need `DATABASE_URL_UNPOOLED` and `DATABASE_URL` to be set, but neither connects (every route is dynamic) and the build doesn't inline them. So the build gets placeholders, and deployments read the real values from Vercel at runtime. Only the migrate step sees a real database URL.
- **Only two steps get the Vercel token** ([#109](https://github.com/Odiethebest/Fair-n-Square/issues/109)). The token can read every Vercel environment's variables, so `VERCEL_TOKEN`, `VERCEL_ORG_ID`, and `VERCEL_PROJECT_ID` go only to the steps that call the Vercel API, `vercel pull` and `vercel deploy`, in their own `env:`. `npm ci`, the CLI install, `prisma generate`, the migration, and `vercel build` run without them; `vercel build` reads the settings and variables that `vercel pull` wrote to `.vercel/`. The CLI install and `vercel pull` run before `npm ci`, so no dependency code has run yet when the token is first used. `vercel deploy` still runs after `vercel build` on the same runner, so build-time code could change what it runs; only a separate deploy job would close that. [`.github/tests/deploy.test.mjs`](.github/tests/deploy.test.mjs) checks the token's scope and the order under `npm run test:hooks`.

Where the settings live (names only; no value is ever in the repo):

| Where                                                 | Names                                                                                                                                                                            |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GitHub repository secrets                             | `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`; `CLAUDE_CODE_OAUTH_TOKEN` for the AI review; `E2E_CLERK_SECRET_KEY` for the E2E tests                                      |
| GitHub repository variables                           | `E2E_CLERK_PUBLISHABLE_KEY` and `E2E_ORGANIZER_EMAIL`, for the E2E tests                                                                                                         |
| GitHub environment `preview`                          | `DATABASE_URL_UNPOOLED`: the Neon `preview` branch's direct URL, for migrations                                                                                                  |
| GitHub environment `production` (deploys from `main`) | `DATABASE_URL_UNPOOLED`: the production branch's direct URL, for migrations                                                                                                      |
| Vercel, Preview and Production                        | `DATABASE_URL` (Secret, that environment's pooled URL), `CLERK_SECRET_KEY` (Secret), `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` (Config). Both use Clerk's development instance for now |

The security rules every feature follows, from [docs/claude/security.md](docs/claude/security.md) (OWASP Top 10):

- **Access control on the server.** Every action and query calls `requireEventRole`, except three that call only `requireUser()`: creating an event, listing my events, and joining with an invite (the token is the authorization). A malformed event ID, a missing event, and a missing role all return the same 404, so event IDs can't be probed. Middleware is never the authorization layer.
- **Results stay hidden** until an event is `RELEASED`, and judge names are never shown to teams, both enforced on the server.
- **Untrusted input.** Zod validates everything that crosses a trust boundary; the database is reached only through Prisma; team descriptions and judge comments are never rendered as HTML; the server never fetches URLs that teams or judges supply.
- **Invite tokens** are random (at least 128 bits), stored only as a hash, expiring, and revocable.
- **Headers.** A CSP with `frame-ancestors` and a `Referrer-Policy` are set in `next.config.ts`.

---

## Working with Claude Code

This project is built with [Claude Code](https://docs.anthropic.com/en/docs/claude-code). The rules it follows are in [`CLAUDE.md`](CLAUDE.md), which imports its longer sections from [`docs/claude/`](docs/claude/).

| Piece                       | Where                                                                        | What it does                                                                                                                                                                                                                                |
| --------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/fix-issue` skill          | [`.claude/skills/fix-issue/`](.claude/skills/fix-issue/)                     | Takes one GitHub issue from its acceptance criteria to an open PR: explore, plan, implement one step at a time with tests, check in a browser. Taken from v1 to v2 (tags `skill-v1`, `skill-v2`)                                            |
| `/clear-review` skill       | [`.claude/skills/clear-review/`](.claude/skills/clear-review/)               | Reads a pull request through GitHub MCP and drafts a C.L.E.A.R. review for separate approval                                                                                                                                                |
| Playwright MCP              | [`.mcp.json`](.mcp.json)                                                     | Lets Claude open the local app in a browser to check acceptance criteria                                                                                                                                                                    |
| GitHub MCP                  | [`.mcp.json`](.mcp.json)                                                     | Read-only access to PRs and issues for reviews; the token comes from an environment variable                                                                                                                                                |
| Permissions                 | [`.claude/settings.json`](.claude/settings.json)                             | Allow, ask, and deny rules: Claude can't read or edit the env files Next.js and Vercel use (`.env.example` is allowed) or `.vercel/`, run `printenv`, `env`, `export`, or `set` to print the environment, force-push, or reset the database |
| Hooks                       | [`.claude/hooks/`](.claude/hooks/)                                           | Format files Claude writes with Prettier, block edits to committed migrations, plans, and session exports, and make Claude fix failing unit tests before it stops when `src/` has changes                                                   |
| AI review workflow          | [`.github/workflows/ai-review.yml`](.github/workflows/ai-review.yml)         | Reviews every PR with `claude-code-action` against the C.L.E.A.R. and security rules, read-only, and posts the review as advice                                                                                                             |
| Security-reviewer sub-agent | [`.claude/agents/security-reviewer.md`](.claude/agents/security-reviewer.md) | Read-only (Read, Grep, Glob): reviews a saved diff against the security rules and reports each finding with file and line, rule, and fix, or "No findings"                                                                                  |

Every issue goes Explore → Plan → Implement → Commit, with explore notes in [`docs/explore/`](docs/explore/) and plans in [`docs/plans/`](docs/plans/). Pull requests get a [C.L.E.A.R. review](docs/claude/clear-review.md) and an AI disclosure, and they're merged with a merge commit, never squashed, so the TDD history stays visible.

Parallel work runs in git worktrees, one Claude Code session each: #41 (status transitions) and #42 (teams and invites) were each built in their own worktree, and both sessions are exported in [`docs/sessions/`](docs/sessions/). The hooks resolve paths against the folder a session started in, so CLAUDE.md's Hooks section says to start a new session inside each worktree.

---

## Project Status

Work runs in two sprints, tracked as GitHub [milestones](https://github.com/Odiethebest/Fair-n-Square/milestones):

- **Sprint 1 (Dec 3–6):** CI, the Claude Code setup, the judging data model, and the first production deploy. See the [Sprint 1 planning](docs/sprints/sprint-1/planning.md) and [retrospective](docs/sprints/sprint-1/retro.md).
- **Sprint 2 (Dec 7–9):** the deliverables (blog post, video, reflections, Showcase) and the optional stories; the judging path landed early, in Sprint 1. See the [Sprint 2 planning](docs/sprints/sprint-2/planning.md) and [retrospective](docs/sprints/sprint-2/retro.md).

Done so far: sign-in, the home page, event creation with a weighted rubric, the organizer's manage page with opening, closing, reopening, and releasing an event, the list of my events, adding teams with invite links for judges and teams and joining through them, automatic judge assignment, judges scoring their assigned teams on a phone, teams editing their project details until judging closes, the team page with results after release, security headers, the full judging data model, the scoring rules (weighted scores, per-judge normalization, ranking), the organizer's results page with the normalized ranking and release, Vercel preview and production deploys, CI on every PR, an AI review of every PR, mutation testing of the domain rules, and Playwright E2E tests of the organizer's path, and of the judge's and the team's paths on a phone.

The blog post is on DEV: [Two People, One AI Writer: What Held Up When We Built Fair-n-Square with Claude Code](https://dev.to/odiethebest/two-people-one-ai-writer-what-held-up-when-we-built-fair-n-square-with-claude-code-25g4) (source: [`docs/blog/post.md`](docs/blog/post.md)). The demo video is on YouTube: <https://www.youtube.com/watch?v=eIhgoV8AgU4> ([#65](https://github.com/Odiethebest/Fair-n-Square/issues/65)). The final Project 3 report is a [PDF](docs/p3-report/CS_6983_P3_Ziqi_Yang_Yunhong_Huang.pdf), built from [`docs/p3-report/`](docs/p3-report/) ([#150](https://github.com/Odiethebest/Fair-n-Square/issues/150)).

---

## Documentation

- Product requirements and user stories: [docs/prd.md](docs/prd.md)
- Index of everything in `docs/`: [docs/](docs/)
- Domain rules: [docs/claude/domain-rules.md](docs/claude/domain-rules.md)
- Coding conventions: [docs/claude/coding-conventions.md](docs/claude/coding-conventions.md)
- Testing strategy: [docs/claude/testing-strategy.md](docs/claude/testing-strategy.md)
- Security rules: [docs/claude/security.md](docs/claude/security.md)
- C.L.E.A.R. review: [docs/claude/clear-review.md](docs/claude/clear-review.md)
- Sprint docs: [docs/sprints/](docs/sprints/)
- Project 3 report: [PDF](docs/p3-report/CS_6983_P3_Ziqi_Yang_Yunhong_Huang.pdf), with its source and fact sheets in [docs/p3-report/](docs/p3-report/)
- Homework write-ups: [HW4](docs/hw4/submission.md), [HW5 (Ziqi)](docs/hw5/README.md), [HW5 (Yunhong)](docs/hw5/yunhong/README.md)

---

## Team

Project 3 for CS 6983, Fall 2026.

- **Ziqi Yang** ([Odiethebest](https://github.com/Odiethebest))
- **Yunhong Huang** ([santiaojun](https://github.com/santiaojun))

---

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE).
