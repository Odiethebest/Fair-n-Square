# Plan: #53 CI: format, lint, typecheck, tests, and npm audit on every PR

Issue #53 · Branch `chore/53-ci-workflow` · Explore note: `docs/explore/53-ci-workflow.md`

Written in the session rather than saved by plan mode, so it has a descriptive name. The session ran autonomously at Yunhong's request; the one decision that changes a dependency (step 1) was approved by her in the session.

## Context

`deploy.yml` (#55) deploys production only after a workflow named `CI` passes on `main`, and no such workflow exists yet. #53 adds it with separate jobs for every check. #39's integration tests are merged, so the Postgres job ships here.

## Steps

### Step 1: make `npm audit --audit-level=high` pass (approved)

- Add `"overrides": { "effect": "3.22.1" }` to `package.json`; change only `effect`'s entry in `package-lock.json`.
- Verify: `npm ci`, `npm ls effect`, `npm audit --audit-level=high` (exit 0), `npm run db:generate`, `npx prisma validate`, `npm run typecheck`, `npm test`, `npm run test:integration` against a local Postgres, `npm run build`.
- If any check fails, revert and report the blocker. Its own commit.

### Step 2: `.github/workflows/ci.yml`

- `name: CI`, on `pull_request` and on `push` to `main`. `permissions: contents: read`. Concurrency cancels older PR runs, never `main` runs.
- Jobs, each with `actions/checkout@v7` (`persist-credentials: false`), `actions/setup-node@v7` (Node 26, `cache: npm`), `npm ci`, and a timeout:
  - `format`: `npm run format:check`
  - `lint`: `npm run lint`
  - `typecheck`: `npm run db:generate` with a placeholder `DATABASE_URL_UNPOOLED`, then `npm run typecheck`
  - `unit`: `npm test`
  - `hooks`: `npm run test:hooks`
  - `integration`: `postgres:17` service with a health check; `TEST_DATABASE_URL` set; `DATABASE_URL_UNPOOLED="$TEST_DATABASE_URL" npm run db:generate`, then `npm run test:integration`
  - `audit`: `npm audit --audit-level=high`
- No secrets, no `pull_request_target`, no write permissions.
- Check: `actionlint` (Docker image, not a dependency), then the workflow's own run on the PR, all jobs green.

### Step 3: docs

- CLAUDE.md: drop "and there is no CI" from the 2026-11-19 lesson (the shadcn part is still true); describe the CI workflow under Deploys/Commands where the integration snippet already mentions CI.
- README: the CI/CD table rows for #53 become Done; the architecture diagram's "CI gates (planned)" names `ci.yml`; a short CI section.
- `docs/plans/README.md`: add the row for #53.

## Verification

- Every job's command passes locally first (format, lint, typecheck, unit, hooks, integration, audit).
- The PR's `CI` run: every job green, with the run URL in the PR.
- Not checked here: the `push` to `main` trigger and the production deploy it starts; both run only after merge.
