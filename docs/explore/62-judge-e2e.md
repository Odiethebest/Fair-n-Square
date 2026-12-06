# Explore: #62 a judge scores a team on a mobile viewport

2026-12-06 · Explore phase (read-only) · Issue #62 · Branch `test/62-judge-e2e`, from `main` at a07d5c8 (#61 merged as PR #119).

## Summary

#61 built everything this test needs: Playwright against a production build on port 3100, a Postgres of its own, `clerk.signIn` with a sign-in token, factories through `e2e/support/db.ts`, and the `E2E` workflow that runs `npm run test:e2e`. The judge path itself works and has integration tests (#57, PR #104), and was checked by hand at 375 px (`docs/p3-evidence/browser-check/02`–`05`). So #62 is one spec and its data, with no app change expected.

## What exists

- **Judge list** (`src/app/events/[eventId]/judge/page.tsx`): "Status: … · N of M submitted", then one link per assigned team whose badge reads "To score" or "Submitted". 404 unless the user is a judge in the event.
- **Scoring form** (`src/app/events/[eventId]/judge/[teamId]/score-form.tsx`): one `number` input per criterion, labelled with the criterion's name; an optional comment; a "Submit scores" button while the event is `JUDGING`.
- **Submit** (`src/server/actions/judging.ts`): saves the scores, marks the assignment submitted, and redirects to `/events/{eventId}/judge`.
- **#61's harness:**
  - `e2e/support/env.ts` names the four `E2E_*` variables.
  - `e2e/support/release-day.ts` builds the organizer's data and has `deleteEvent`.
  - `playwright.config.ts` has one project, `chromium` (Desktop Chrome), and `testDir: "./e2e"`.
  - `e2e.yml` runs `npm run test:e2e`, so every spec in `e2e/` runs in the `E2E` job.
- **Open PR #120** (Ziqi) changes `playwright.config.ts` (`testMatch: "**/*.spec.ts"`), `package.json`, and `vitest.config.mts`.

## What the acceptance criteria need

| AC                                                                                                                                                                                                           | Change                                                                                       | How to check it                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Given an event in `JUDGING` and a signed-in judge test user on a 375 px viewport, when the judge opens an assigned team, fills in every criterion, and submits, then their list shows that team as submitted | `e2e/judge-score-mobile.spec.ts`, with data built per test in `e2e/support/judging-day.ts`   | The spec passes in the `E2E` job, and fails when submitting is broken on purpose (then reverted) |
| The test runs in the CI E2E job                                                                                                                                                                              | Nothing to change: `e2e.yml` runs `npm run test:e2e`, which runs every `*.spec.ts` in `e2e/` | `npx playwright test --list` lists both specs; the job's log names it                            |

## Choices

1. **The viewport goes in the spec (`test.use`), not a second Playwright project.** This leaves `playwright.config.ts` alone: it's Ziqi's file (#37), and open PR #120 changes it. The spec uses 375 × 812 with `isMobile` and `hasTouch`, which Chromium supports (WebKit isn't installed in CI).
2. **The judge is the existing E2E test user, in the JUDGE role only.** Roles are per event (architecture decision 3), so the test creates an event where the signed-in user is a judge and the organizer is a made-up user ID. No second Clerk user, secret, or variable is needed, so #62 adds no human setup beyond #61's. `E2E_ORGANIZER_EMAIL` keeps its name. Renaming it would touch Ziqi's workflow, env check, and docs, and the name is only a label.
3. **Data that fails if the wrong thing happens.**
   - The judge has two teams. Only one is scored, so a list that marked every team, or none, fails.
   - The event has three criteria, not the factories' two, so "fills in every criterion" means more than one or two fields.
   - The test also checks the database: the assignment has `submittedAt` set and one score per criterion.
4. **Phone layout check:** after each page loads, the page must not scroll sideways at 375 px (`scrollWidth <= clientWidth`). This is the Definition of Done's "judge screens checked at 375 px", made automatic.
5. **Separate data and cleanup, as #61 does.** Each test builds its own event and deletes it in `afterEach`, reusing `deleteEvent`.

## Risks and limits

- **No local run is possible in this session**, and the `E2E` job fails on `main` too. The repo has no Clerk test application, test user, `E2E_CLERK_SECRET_KEY` secret, or `E2E_*` variables yet. That setup is human-only (CLAUDE.md: never give Claude the secret key). So the spec can be typechecked, linted, and listed, but not run.
- **The "can fail" proof** (the 2026-11-20 lesson) needs that run. The app already works, so the spec isn't a genuine RED. It's committed as `test(e2e):`, without a `[RED]` tag, as #61's organizer spec was. After the Clerk setup, break the submit once and see the spec fail. For example, comment out the `submittedAt` update in `src/server/actions/judging.ts`. Then revert.
- **The `E2E` job's single job is named `organizer`.** The judge spec runs in it too. Renaming the job is cosmetic and is Ziqi's file, so this PR leaves it.

## Results (2026-12-06, after steps 0–2)

| Check                                                                                                       | Result                                                                                                                                                                                                                |
| ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run typecheck`, `npm run lint`                                                                         | Pass                                                                                                                                                                                                                  |
| `npm run format:check`                                                                                      | The committed files pass; it flags only an untracked local file outside this change                                                                                                                                   |
| `npm test`                                                                                                  | 18 files, 351 tests pass (Vitest doesn't pick up the spec)                                                                                                                                                            |
| `npm run test:hooks`                                                                                        | 90 tests: 86 pass, 4 fail. All 4 are in `.github/tests/ai-review.test.mjs` and fail with `jq: command not found`, because jq isn't installed on this Windows machine. No hook or workflow file changed; CI runs these |
| `npx playwright test --list` with placeholder `E2E_*` values (`pk_test_`/`sk_test_` prefixes, no real keys) | Lists both specs in the `chromium` project, so `npm run test:e2e` and the `E2E` job run the judge spec                                                                                                                |
| `npm run test:e2e`                                                                                          | **Not run.** The Clerk test application, its user, and the `E2E_*` values don't exist yet, here or in the repo                                                                                                        |

Not verified here, and needed before #62 is done:

- **The spec end to end, locally and in the `E2E` job,** once the human Clerk setup from #61 exists.
- **That it can fail:** comment out the `submittedAt` update in `src/server/actions/judging.ts`, run the spec, see it fail on "Submitted", and revert.
