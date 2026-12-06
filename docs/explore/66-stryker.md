# #66 Stryker on src/domain: explore note

Issue #66 · Branch `chore/66-stryker` (from `main` a07d5c8) · 2026-12-06 · Ziqi approved adding Stryker on 2026-12-06, as #66 asks.

## Summary

`@stryker-mutator/core` and `@stryker-mutator/vitest-runner` 10.1.1 work with this repo's Vitest 5.1.1. A trial run on `src/domain` with the unit config scored **94.92%** in 12 seconds, so #66's 80% target holds without new tests. Of the 42 mutants that weren't killed, one shows a real gap: the order of unranked teams in `buildEventRanking` is never tested against an unsorted input. The rest are equivalent or defensive.

## What exists

- `src/domain`: 10 modules, 10 test files, 221 unit tests that run in about 0.2 seconds (`vitest.config.mts`, `src/**/*.test.ts`).
- CLAUDE.md lists `npm run test:mutation` under "Planned"; `docs/claude/testing-strategy.md` sets the target (80% for `src/domain`); README says it's planned (#66).
- `ci.yml` is Yunhong's file (#37), and #66 doesn't ask for a CI job.

## The packages (read from the installed copies)

- `@stryker-mutator/vitest-runner` 10.1.1 declares `vitest >=2.0.0` and calls Vitest's public `createVitest` from `vitest/node`. Its options: `configFile`, `dir`, `related` (default true), `pool`.
- `@stryker-mutator/core` needs Node 22 or later (CI uses 26).
- Installing both with `--save-exact` added 166 packages to the lockfile and changed or removed none (compared by `jq` over `packages`, before and after).
- `npm audit --audit-level=high` still passes. There are 5 new moderate advisories, all in Stryker's own dependencies (`minimatch`, `qs`, `typed-rest-client`), dev-only and never in the app.

## Trial run (stryker.config.mjs, not committed yet)

`testRunner: "vitest"`, the unit config, `mutate: src/domain/**/*.ts` without tests, `coverageAnalysis: "perTest"`, reporters clear-text, progress, and HTML in `reports/mutation/`.

| File             | Score  | Killed | Timeout | Survived | No coverage |
| ---------------- | ------ | ------ | ------- | -------- | ----------- |
| All files        | 94.92% | 782    | 3       | 40       | 2           |
| assignment.ts    | 90.76% | 105    | 3       | 11       | 0           |
| event-access.ts  | 100%   | 8      | 0       | 0        | 0           |
| event-list.ts    | 87.50% | 35     | 0       | 5        | 0           |
| event-ranking.ts | 94.67% | 71     | 0       | 3        | 1           |
| event-status.ts  | 100%   | 29     | 0       | 0        | 0           |
| invites.ts       | 99.13% | 114    | 0       | 1        | 0           |
| judging.ts       | 100%   | 62     | 0       | 0        | 0           |
| rubric.ts        | 97.78% | 176    | 0       | 4        | 0           |
| scoring.ts       | 91.46% | 75     | 0       | 7        | 0           |
| team-results.ts  | 91.45% | 107    | 0       | 9        | 1           |

Stryker deleted its sandbox (`.stryker-tmp/`) after the run. An interrupted run leaves it, and `tsconfig.json` includes `**/*.ts`, so a leftover sandbox would be typechecked and linted.

## The 42 mutants that weren't killed

- **A real gap (1):** `event-ranking.ts:88`, `.sort(byName)` on the unranked rows removed. The test "lists unranked teams after the ranked ones, by name" passes its unranked teams already in name order (Alpha, then Echo), so it can't tell. Passing them out of order fixes the test without changing what it expects.
- **Equal keys in comparators (20):** `event-list.ts:68–71`, `event-ranking.ts:98–101` (including the one with no coverage), `scoring.ts:87–88`, `team-results.ts:59`, `assignment.ts:126`. They change what a comparator returns for two equal IDs or names. IDs are unique and the sorts are stable, so no caller sees a difference.
- **The seeded shuffle (10):** `assignment.ts:110–156`. They change the hash, the PRNG's arithmetic, or the Fisher–Yates bounds; `i >= 0` swaps the first element with itself. The tests check what the domain rules require (determinism per seed, k distinct judges, no conflicts, balanced load), not one exact sequence, and a changed PRNG still gives a valid, deterministic shuffle. The `atI`/`atJ` guard exists for `noUncheckedIndexedAccess`; both are always defined in range.
- **Defensive or equivalent (11):**
  - `team-results.ts:126, 131`: a `null` URL makes `new URL` throw, which the same function catches as "no link"; and the URL parser already trims spaces.
  - `team-results.ts:72` (two, one with no coverage): a score for a criterion that isn't in the rubric. Server code never builds one.
  - `invites.ts:72`: `m.role === "TEAM"`; the database `CHECK` sets `teamId` exactly for TEAM members.
  - `rubric.ts:107`: the criteria value returned with `criteria_missing`; `validateEventDraft` uses the value only when there are no errors.
  - `rubric.ts:120`: upper- instead of lower-case keys for duplicate names, which compares names case-insensitively just the same.
  - `rubric.ts:137` (two): adding an empty name to the seen set. An empty name gets `criterion_name_required` before the duplicate check, so the set is never asked about it.
  - `scoring.ts:70`: `<=` versus `<` at exactly 1e-9, the ranking tolerance, which no realistic score difference hits.

## Choices

1. **`npm run test:mutation`** runs `stryker run` with `stryker.config.mjs` as in the trial, plus `thresholds: { high: 90, low: 80, break: 80 }`, so a score below #66's 80% fails the command.
2. **Fix the one real gap** in the existing test's input order, and show with Stryker that the mutant is killed after the change and survived before. No other test changes: the remaining survivors are listed above as accepted.
3. **Ignore Stryker's output:** `reports/` and `.stryker-tmp/` in `.gitignore`, ESLint's ignores, and `tsconfig.json`'s `exclude`.
4. **No CI job.** #66 doesn't ask for one and `ci.yml` is Yunhong's. A job would take about a minute, including `npm ci`. It is a suggestion for her, not part of this PR.
5. **Docs:** CLAUDE.md (`test:mutation` out of "Planned", which leaves "Planned" empty, so the heading goes), testing strategy (the target is met, with the score), README (the Testing table and the "Also planned" sentence), and `docs/plans/README.md`.

## Results (2026-12-06, after steps 0–3)

| Check                                       | Result                                                                                                   |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `npm run test:mutation`                     | 95.04% (783 killed, 3 timed out, 39 survived, 2 with no coverage) in about 10 seconds; exit 0            |
| The break threshold                         | Set to 99 for one run: "Final mutation score 94.92 under breaking threshold 99", exit 1; then back to 80 |
| A leftover sandbox                          | A probe file with a type error in `.stryker-tmp/`: `tsc --noEmit` passed and ESLint ignored it (deleted) |
| `npm audit --audit-level=high`              | Passes; the 5 new moderate advisories are in Stryker's dev-only dependencies                             |
| `npm run typecheck`, `lint`, `format:check` | Pass                                                                                                     |
| `npm test`                                  | 18 files, 351 tests pass                                                                                 |

What happened along the way:

- **The real gap took three teams, not two.** Swapping Alpha and Echo killed the "no sort" mutant at `event-ranking.ts:88`, but `return true ? -1 : 1` at line 101 then survived. V8's sort with a comparator that always says -1 reverses its input, and the reverse of Echo, Alpha is sorted. With Echo, Alpha, Kilo (neither sorted nor reverse-sorted), both are killed. `event-ranking.ts` went from 94.67% to 96.00%.
- **ESLint** flagged the config's anonymous default export (`import/no-anonymous-default-export`), so it exports a named `config`.

The 42 survivors listed above, minus the one fixed, are the accepted ones: 20 comparator ties, 10 seeded-shuffle internals, and 11 defensive or equivalent. Any new survivor after a change to `src/domain` is either a missing test or belongs in one of these groups, with a reason.

Not done here: a `mutation` job in `ci.yml` (Yunhong's file). It would take about a minute with `npm ci`.

## The security review (after step 3)

The `security-reviewer` sub-agent on `git diff origin/main...94eddd7` (lockfile left out) had one should-fix finding: **Stryker copied every file in the project root into its sandbox, env files included.** This note said above that Stryker deleted its sandbox after the run. That holds only for a successful run.

- Stryker 10.1.1 doesn't read `.gitignore`. Its fixed ignore list is `node_modules`, `.git`, `*.tsbuildinfo`, `/stryker.log`, `.next`, `.nuxt`, `.svelte-kit`, and its own output (`node_modules/@stryker-mutator/core/dist/src/fs/project-reader.js`). So `.env`, `.vercel/`, `.claude/`, and `.playwright-mcp/` would be copied into `.stryker-tmp/sandbox-*/`.
- After an error, Stryker keeps the sandbox unless `cleanTempDir` is `"always"` (`stryker.js`). An interrupted run keeps it too.
- `.claude/settings.json` denies `Read(./.env)` and similar by root path, so a later session could read a copy in the sandbox and print it into a committed session export.

The fix (in `stryker.config.mjs`):

- `ignorePatterns` is now an allow-list: everything at the root is ignored except `src/`, `package.json`, `tsconfig.json`, and `vitest.config.mts`.
- `cleanTempDir: "always"`.

How it was checked:

| Check                                                                         | Result                                                                                                                                                                                                                                                                                    |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A run with `--cleanTempDir false`, then the sandbox's top level, by name only | `src/`, `package.json`, `tsconfig.json`, `vitest.config.mts`, a link to `node_modules`, and `.next/` holding only a link to the project's `.next/node_modules` (Stryker links every `node_modules` it finds). Score unchanged at 95.04%. The sandbox was then deleted with `find -delete` |
| A failing probe test that imports a domain module                             | The dry run failed (exit 1) and no sandbox was left. With `--cleanTempDir true`, Stryker's default, the same run left `.stryker-tmp/sandbox-*`. The probe and the leftover sandbox were deleted                                                                                           |

- **The first probe didn't import a domain module, so Stryker never ran it.** The Vitest runner's `related` mode runs only tests that import the mutated files: 259 of the 351 unit tests.
- **Not changed:** the reviewer also suggested denying `Read(./.stryker-tmp/**)` in `.claude/settings.json` as a backstop. With the allow-list, no env file reaches the sandbox, and `settings.json` is a shared file (#37), so it's left as a suggestion for Yunhong. `docs/claude/security.md` now states the rule for tools that copy the project.
