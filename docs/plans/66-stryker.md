# Plan: #66 Stryker mutation testing on src/domain

Issue #66 · Branch `chore/66-stryker` (worktree `/private/tmp/fair-n-square-issue-42`, from `main` a07d5c8) · Explore note: `docs/explore/66-stryker.md`

Approved by Ziqi on 2026-12-06. Plan mode's file for this session was `ethereal-purring-magpie.md`, #61's committed plan, so the plan was shown in the chat and saved here.

## Context

#66 is optional (+3 bonus): `npm run test:mutation` runs Stryker with the Vitest runner on `src/domain`, the score is 80% or more (or the PR lists the surviving mutants we accept), and CLAUDE.md moves `test:mutation` out of "Planned". Ziqi approved adding Stryker on 2026-12-06. A trial run scored 94.92% in 12 seconds (782 killed, 3 timed out, 40 survived, 2 with no coverage).

## Steps (one commit each; `(#66)` and `[plan n/3]`)

0. **docs:** the explore note, this plan, and a row in `docs/plans/README.md`.
1. **chore(test): Stryker.**
   - Dev dependencies `@stryker-mutator/core` and `@stryker-mutator/vitest-runner`, exactly 10.1.1. They add 166 packages and change none; `npm audit --audit-level=high` still passes.
   - `stryker.config.mjs`: the Vitest runner with the unit config, `mutate` on `src/domain` without its tests, `perTest` coverage, clear-text, progress, and HTML reports in `reports/mutation/`, and thresholds high 90, low 80, break 80.
   - Script `"test:mutation": "stryker run"`.
   - Ignore `reports/` and `.stryker-tmp/` in `.gitignore`, ESLint, and `tsconfig.json`'s `exclude`, since a leftover sandbox would otherwise be typechecked.
   - Prove the break threshold works: set it to 99 once, see the command exit 1, and revert.
2. **test(domain): the one real gap.** At `event-ranking.ts:88`, removing `.sort(byName)` on the unranked teams survives, because the test passes them already in name order. Swap the input order (the expected rows don't change). Show the mutant survived before and is killed after.
3. **docs:**
   - CLAUDE.md: the `test:mutation` command, and the "Planned" list goes because it is empty.
   - Testing strategy: the target is met, with the score.
   - README: a Testing table row, and "Also planned" goes.
   - The explore note's Results, with the accepted survivors: 20 comparator ties, 10 seeded-shuffle internals, and 11 defensive or equivalent.

Not in scope: a CI job. `ci.yml` is Yunhong's file and #66 doesn't ask for one; suggest it to her.

## Verification

`typecheck`, `lint`, `format:check`, `npm test`, `npm run test:mutation` (80% or more, exit 0), `test:hooks`, and `npm audit --audit-level=high`.
