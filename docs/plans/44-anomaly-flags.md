# Plan: #44 anomaly flags for the progress board (US6)

Written in the session, not by plan mode (2026-12-06), following Sprint 2's plan (`docs/sprints/sprint-2/planning.md`). Explore note: [`44-anomaly-flags.md`](../explore/44-anomaly-flags.md).

## Steps

0. **Explore note and this plan,** plus a row in `docs/plans/README.md`.
1. **[RED] `src/domain/anomaly.test.ts`,** then **stop for Yunhong's review.** Example tests for each criterion and boundary in the explore note's table, two fast-check properties, and the import check.
2. **GREEN: `src/domain/anomaly.ts`,** with `FLAT_MIN_SUBMISSIONS = 3`, `OUTLIER_MIN_OTHER_JUDGES = 2`, `OUTLIER_SCALE_FRACTION = 0.3`, and ranking's 1e-9 tolerance (exported from `scoring.ts` rather than copied).
3. **Docs:** the tolerance decision in `docs/claude/domain-rules.md`, and the explore note's results. `npm run test:mutation` on the new file.

## Not changed

Any server, UI, schema, or migration. #46 wires it in.

## Verification

`npm run typecheck`, `lint`, `format:check`, `npm test`, `npm run test:mutation`, and the `security-reviewer` sub-agent on the diff. CI green, and Ziqi's review before merge.
