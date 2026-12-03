## Testing strategy

- **Strict TDD** for everything in `src/domain` and for authorization rules, one acceptance criterion at a time:
  - RED: write only the test for the current criterion and run it. It must fail on an assertion, not on a syntax or import error. Then stop for review.
  - GREEN: write the minimum code to pass. Do not edit tests. Do not implement later criteria.
  - REFACTOR: improve the code without changing behavior; all tests stay green.
- **Unit tests** (`src/**/*.test.ts`, next to the code): domain functions, with fast-check properties for assignment, normalization, and ranking. Compare floating-point values with a tolerance. Vitest only picks up `src/**/*.test.ts`, in the `node` environment.
- **Integration tests** (planned; `tests/integration/`): server actions and queries against a real Postgres, never a mocked database. Every action has tests showing that each non-permitted role, and members of other events, are rejected.
- **E2E tests** (planned; `e2e/`): one happy path per role. The organizer sets up and assigns, a judge scores on a mobile viewport, and a team sees results after release.
- **Targets** (planned): at least 70% coverage overall (enforced in CI), aiming for 90% or more in `src/domain`; mutation score of 80% or more for `src/domain`.
- Build test data with the factories in `tests/factories.ts` (planned). Each integration test starts from a clean database.
