## Testing strategy

- **Strict TDD** for everything in `src/domain` and for authorization rules, one acceptance criterion at a time:
  - RED: write only the test for the current criterion and run it. It must fail on an assertion, not on a syntax or import error. Then stop for review.
  - GREEN: write the minimum code to pass. Do not edit tests. Do not implement later criteria.
  - REFACTOR: improve the code without changing behavior; all tests stay green.
- **Unit tests** (`src/**/*.test.ts`, next to the code): domain functions, with fast-check properties for assignment, normalization, and ranking. Compare floating-point values with a tolerance. `npm test` only picks up `src/**/*.test.ts` and the E2E helpers' own tests in `e2e/support/**/*.test.ts`, in the `node` environment.
- **Integration tests** (`tests/integration/`, run with `npm run test:integration`): server actions and queries against a real Postgres, never a mocked database. Every action has tests showing that each non-permitted role, and members of other events, are rejected. Only Clerk identity is stubbed: call `signInAs(userId)` from `tests/integration/clerk-stub.ts`. Zod, `requireEventRole`, Prisma, and `notFound()` stay real.
- **E2E tests** (`e2e/`, run with `npm run test:e2e`): one happy path per role, in Playwright against a production build. Done: the organizer releases a `CLOSED` event and sees the normalized ranking (#61). Planned: a judge scores on a mobile viewport (#62), and a team sees results after release. Sign in with `clerk.signIn({ page, emailAddress })` from `@clerk/testing/playwright` (a sign-in token; test users have no password). Each test builds its own data with the factories through `e2e/support/db.ts` and deletes it afterwards, so a retry starts clean. Pick data that fails if the rule under test is skipped (the organizer test's raw-mean order differs from its normalized order).
- **Coverage:** `npm run test:coverage` runs unit and integration tests together over `src/domain`, `src/server`, and `src/lib` (the UI is left to E2E tests; generated code is outside these folders). CI's `coverage` job fails below 70% lines and uploads the report. Aim for 90% or more in `src/domain`.
- **Mutation target** (planned): a score of 80% or more for `src/domain`.
- Build test data with the factories in `tests/factories.ts`. Each integration test starts from a clean database.
