# Plan: #128 a team sees its results after release (E2E)

Written in the session, not by plan mode (2026-12-06), following Yunhong's Sprint 2 execution plan. Explore note: [`128-team-e2e.md`](../explore/128-team-e2e.md).

## Steps

0. **Explore note and this plan,** plus a row in `docs/plans/README.md`.
1. **The spec and its data** (`test(e2e):`, not `[RED]`, since the page already works):
   - `e2e/support/team-day.ts`: a `RELEASED` or `CLOSED` event where the signed-in user is the only member of Comet, with the TEAM role only. The organizer and the two judges are made-up user IDs. Returns the event ID and every judge's user and member ID.
   - `e2e/team-results-mobile.spec.ts`, at 375 × 812 with `isMobile` and `hasTouch`:
     1. **RELEASED:** the ranking rows read #1 Aurora, #2 Comet (your team), #3 Beacon, #4 Delta, Unranked Echo. Averages Impact 2, Execution 7. Only Comet's comment shows. No judge ID in the HTML. No sideways scroll.
     2. **CLOSED:** Comet's details and "Results appear here after the organizers release them."; no "Ranking", averages, or comments heading; no comment text. No judge ID in the HTML. No sideways scroll.
   - Delete the event after each test.
2. **Docs:** `docs/claude/testing-strategy.md` and the README list the team path as done, and the explore note gets its results.
3. **Can-fail check in CI:** a temporary commit makes `buildTeamResults` rank by raw mean. The `E2E` run fails on the ranking rows, then a revert commit follows. Both runs are linked in the PR.

## Not changed

The app, `playwright.config.ts`, `e2e.yml`, `package.json`, and any secret or variable.

## Verification

`npm run typecheck`, `lint`, `format:check`, and `npm test`. `npx playwright test --list` with placeholder values lists three specs. The `security-reviewer` sub-agent on the diff. The `E2E` job is green on the PR, and red only on the temporary break.
