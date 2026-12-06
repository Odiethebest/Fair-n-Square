# Explore: #53 CI: format, lint, typecheck, tests, and npm audit on every PR

2026-12-05 · Explore phase · Issue #53 · Branch `chore/53-ci-workflow` from `main` at dc5d9bc

## Summary

The repo has two workflows, `deploy.yml` (#55) and `ai-review.yml` (#56), and no `CI`. `deploy.yml` already waits for a workflow named exactly `CI` (`workflow_run`, `workflows: [CI]`) before a production deploy, so a failing `CI` run on `main` blocks production. Every check the issue lists passes locally on `main` except `npm audit --audit-level=high`, which fails on a Prisma dependency. #39 is merged (PR #71), so the integration job ships in this PR, not in a follow-up.

## Confirmed findings

1. **Baseline on `main` (dc5d9bc), Node 22.14 and npm 10.9 on Windows:**
   - `npm run format:check`: passes for tracked files. The only warning is an untracked local file that CI won't check out.
   - `npm run lint`: passes.
   - `npm run typecheck`: passes (after `npm run db:generate`).
   - `npm test`: 173 tests in 8 files pass.
   - `npm run test:hooks`: 49 tests in 5 suites pass.
   - `npm audit --audit-level=high`: **exit 1**. Three high findings that share one cause: `prisma@7.10.1` → `@prisma/config@7.10.1` → `effect@3.20.0` ([GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw), ReDoS in `Schema.TemplateLiteral`, vulnerable `<= 3.22.0`, first patched `3.22.1`). The other finding, minimatch 11.0.9 ([GHSA-3924-r96c-gp9w](https://github.com/advisories/GHSA-3924-r96c-gp9w)), is low severity and doesn't fail `--audit-level=high`.
2. **No upgrade fixes it.** `@prisma/config@7.10.1` pins `effect` to exactly `3.20.0`, 7.10.1 is the latest stable Prisma, and `npm audit fix --force` would install `prisma@6.12.0`. `effect` 3.22.1 has the same dependencies as 3.20.0 (`@standard-schema/spec ^1.0.0`, `fast-check ^3.23.1`).
3. **The generated Prisma client:** `src/generated/` is gitignored and has no postinstall hook. With it moved aside, `npm run lint` (which ignores `src/generated/**`) and `npm test` still pass, so only typecheck and the integration tests need `npm run db:generate` first. `prisma.config.ts` reads `DATABASE_URL_UNPOOLED` with `env()`, so `prisma generate` needs it set but doesn't connect; `deploy.yml` passes a placeholder URL for the same reason.
4. **Integration tests** need only `TEST_DATABASE_URL`. `tests/integration/global-setup.ts` creates a schema, runs `prisma migrate deploy` into it, and drops it. They passed (67 tests, 8 files) against a throwaway local `postgres:17` container. #39 checked them against Postgres 15; Neon's default for new projects is 17.
5. **Hook tests** (`npm run test:hooks`) need Node and Git, and they run Prettier from `node_modules`. They make temp git repos with names that contain spaces, so they run on a Linux runner as they do here.
6. **Conventions to match from `deploy.yml` and `ai-review.yml`:** `actions/checkout@v7` with `persist-credentials: false`, `actions/setup-node@v7` with Node 26 and `cache: npm`, top-level `permissions` kept small, a `timeout-minutes` on every job, and a header comment that links the explore note.
7. **CI needs no secrets.** Nothing in format, lint, typecheck, the unit, hook, or integration tests, or the audit reads a secret. The Postgres service's password is a throwaway value inside a container that exists only for that job.
8. **Lessons in CLAUDE.md:** the 2026-11-19 lesson "shadcn/ui isn't installed (use plain Tailwind), and there is no CI" is half true after this lands: `src/components/` still doesn't exist, so the shadcn part stays.

## Decisions

1. **The audit:** override `effect` to `3.22.1` in `package.json` (approved by Yunhong in the session), as its own commit, rather than leave the job red (it would block production) or make it non-blocking (it would weaken the gate). The lockfile is edited by hand for that one entry, because `npm install` with npm 10 also drops the `libc` fields that a newer npm wrote.
2. **One job per check,** so a PR shows which check failed: `format`, `lint`, `typecheck`, `unit`, `hooks`, `integration`, `audit`. `hooks` isn't in the issue, but the user asked for the hook tests in CI, and they cost about 10 s.
3. **`npm ci` in every job,** as the issue asks, including `audit`, even though `npm audit` reads only the lockfile.
4. **Postgres 17** service, health-checked with `pg_isready`.
5. **Concurrency:** a newer push cancels an older PR run, but runs on `main` are never cancelled, because `deploy.yml` deploys only after a `CI` run succeeds. Each push to `main` gets a concurrency group of its own commit: the first version shared one group per ref with `cancel-in-progress: false`, which still cancels a pending run when a third push queues (found by the AI review on PR #99).
6. **Out of scope:** the temporary `workflow_dispatch` trigger in `deploy.yml` says to remove it "once CI is on main". That belongs to #55's owner after this merges, so this PR leaves it. Requiring the checks on `main` is Ziqi's step after merge.

## Gaps

- `actionlint` isn't a project dependency. It runs once, locally, from its Docker image, and adds nothing to the repo.
- The workflow's real test is its own run on the PR. A deliberately failing commit isn't pushed: each job runs an existing npm script whose failure exits nonzero.
