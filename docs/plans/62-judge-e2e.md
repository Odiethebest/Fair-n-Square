# Plan: #62 a judge scores a team on a mobile viewport

Written in the session, not by plan mode (2026-12-06). Explore note: [`62-judge-e2e.md`](../explore/62-judge-e2e.md).

## Steps

0. **Explore note and this plan.** Add a row to `docs/plans/README.md`.
1. **The spec and its data** (`test(e2e):`, not `[RED]`: the app already works and the spec can't run without the human Clerk setup, so a RED can't be shown):
   - `e2e/support/judging-day.ts`: a `JUDGING` event with three criteria. The signed-in user is its only JUDGE, the organizer is a made-up user ID, and two teams are assigned to the judge.
   - `e2e/judge-score-mobile.spec.ts`, at 375 × 812 with `isMobile` and `hasTouch`:
     1. Sign in, build the data, and open the judge list. It shows 0 of 2 submitted, and both teams read "To score".
     2. Open the first team, fill in every criterion, and submit.
     3. Back on the list: that team reads "Submitted", the other still reads "To score", and the list shows 1 of 2 submitted.
     4. In the database, the assignment is submitted with one score per criterion.
     5. Neither page scrolls sideways.
   - Delete the event after each test.
2. **Docs:** README (E2E paragraph and status table), `docs/claude/testing-strategy.md`, and this explore note's results.

## Mapping to the acceptance criteria

| AC | Step |
|---|---|
| A judge on a 375 px viewport with an event in `JUDGING` opens an assigned team, fills in every criterion, submits, and the list shows the team as submitted | 1 |
| The test runs in the CI E2E job | 1. `e2e.yml` runs every spec in `e2e/`; checked with `npx playwright test --list` |

## Not changed

`playwright.config.ts`, `.github/workflows/e2e.yml`, `package.json` (Ziqi's files, with #120 open on the first and last), the app, and the Clerk setup.

## Verification

- `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, `npm run test:hooks`.
- `npx playwright test --list` with placeholder `E2E_*` values (`pk_test_`/`sk_test_` prefixes, not real keys) lists both specs.
- `security-reviewer` sub-agent on the diff.
- After the human Clerk setup: `npm run test:e2e` passes locally and in the `E2E` job. Breaking the submit once makes the spec fail, and the break is then reverted.
