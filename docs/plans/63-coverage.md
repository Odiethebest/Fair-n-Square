# Plan: #63, measure coverage and fail CI below 70%

Issue: <https://github.com/Odiethebest/Fair-n-Square/issues/63>. Explore note: [`../explore/63-coverage.md`](../explore/63-coverage.md). Written in the session, not by plan mode.

1. **Docs:** this plan and the explore note.
2. **Coverage run:**
   - Add `@vitest/coverage-v8@5.1.1` (approved 12/3), with the lockfile change limited to the new packages.
   - Add `vitest.coverage.config.mts` (projects `unit` and `integration`, `v8` over `src/domain`, `src/server`, `src/lib`, 70% lines) and the `npm run test:coverage` script.
   - Check: the run passes locally, and the same run with a 99% threshold exits non-zero.
3. **CI:** a `coverage` job with a Postgres service that runs `npm run test:coverage` and uploads `coverage/` as the `coverage-report` artifact. actionlint passes.
4. **Docs:**
   - CLAUDE.md: move `test:coverage` out of "Planned", and add the job to the CI paragraph.
   - `docs/claude/testing-strategy.md`: the 70% target is enforced.
   - README: state the coverage scope and the CI job.
   - Plan index row.
