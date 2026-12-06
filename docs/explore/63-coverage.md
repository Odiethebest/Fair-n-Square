# Explore: #63, measure coverage and fail CI below 70%

Read-only exploration before planning. Issue: <https://github.com/Odiethebest/Fair-n-Square/issues/63>.

## What exists

- Two Vitest configs: `vitest.config.mts` (unit, `src/**/*.test.ts`, no database) and `vitest.integration.config.mts` (`tests/integration/**/*.test.ts`, with `globalSetup`, `setupFiles` that mock `@/server/db` and Clerk, and `fileParallelism: false`). Both set the `@` alias. Neither has a `name`, so both default to the package name.
- `.gitignore` already ignores `/coverage`.
- CI (`.github/workflows/ci.yml`) has one job per check; `integration` runs a `postgres:17` service and sets `TEST_DATABASE_URL`.
- Vitest is 5.1.1. `@vitest/coverage-v8` was approved on 12/3; its 5.1.1 peers on `vitest: 5.1.1` exactly. Installing it unpinned resolves 5.1.2 and bumps Vitest and Rolldown with it, and npm 10 also strips `libc` fields from unrelated lockfile entries.
- CLAUDE.md lists `npm run test:coverage` under "Planned"; `docs/claude/testing-strategy.md` lists the 70% target as planned; README's testing section states the planned scope.

## Decisions

- A third config, `vitest.coverage.config.mts`, runs both as Vitest `projects` that `extend` the existing configs with distinct names (`unit`, `integration`), so the existing configs stay unchanged and the integration setup applies only to integration files.
- Coverage: the `v8` provider over `src/domain`, `src/server`, and `src/lib` (`*.ts`, tests excluded). `src/app` is left to the E2E tests; the generated client lives in `src/generated`, outside the measured folders. Threshold: 70% lines. Reports: `text` (CI log), `html` (artifact), `json-summary`.
- A separate `coverage` job in CI with its own Postgres service, so the existing `unit` and `integration` jobs keep reporting on their own. It uploads `coverage/` with `actions/upload-artifact@v7` even when the threshold fails.
- Install with `npm@11 install -D @vitest/coverage-v8@5.1.1`: an exact version on the command line so the lockfile resolves 5.1.1 and nothing else moves, and npm 11 so the lockfile keeps its `libc` fields. `package.json` gets `^5.1.1`, the same range style as `vitest` itself; the lockfile pins the version, and a later upgrade moves both packages together (their peer ranges are exact).
