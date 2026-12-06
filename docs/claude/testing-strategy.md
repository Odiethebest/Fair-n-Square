## Testing strategy

- **Strict TDD** for everything in `src/domain` and for authorization rules, one acceptance criterion at a time:
  - RED: write only the test for the current criterion and run it. It must fail on an assertion, not on a syntax or import error. Then stop for review.
  - GREEN: write the minimum code to pass. Do not edit tests. Do not implement later criteria.
  - REFACTOR: improve the code without changing behavior; all tests stay green.
- **Unit tests** (`src/**/*.test.ts`, next to the code): domain functions, with fast-check properties for assignment, normalization, and ranking. Compare floating-point values with a tolerance. `npm test` only picks up `src/**/*.test.ts`, in the `node` environment.
- **Integration tests** (`tests/integration/`, run with `npm run test:integration`): server actions and queries against a real Postgres, never a mocked database. Every action has tests showing that each non-permitted role, and members of other events, are rejected. Only Clerk identity is stubbed: call `signInAs(userId)` from `tests/integration/clerk-stub.ts`. Zod, `requireEventRole`, Prisma, and `notFound()` stay real.
- **E2E tests** (planned; `e2e/`): one happy path per role. The organizer sets up and assigns, a judge scores on a mobile viewport, and a team sees results after release.
- **Coverage:** `npm run test:coverage` runs unit and integration tests together over `src/domain`, `src/server`, and `src/lib` (the UI is left to E2E tests; generated code is outside these folders). CI's `coverage` job fails below 70% lines and uploads the report. Aim for 90% or more in `src/domain`.
- **Mutation target** (planned): a score of 80% or more for `src/domain`.
- Build test data with the factories in `tests/factories.ts`. Each integration test starts from a clean database.
