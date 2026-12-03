## Coding conventions

- No `any` (use `unknown` and narrow). No non-null `!` outside tests.
- Named exports. Default exports only where Next.js requires them (`page`, `layout`, `route`, and similar).
- Import through the `@/` alias (maps to `src/`). File names are kebab-case; React components are PascalCase.
- Server actions go in `src/server/actions/<feature>.ts` and queries in `src/server/queries/<feature>.ts`. Return DTOs, never raw Prisma objects.
- Validation failures are values: the domain returns `{ ok: false, errors: { code, path }[] }`, a form action returns `{ errors, entered }` so the form keeps what was typed, and the UI maps codes to messages.
- Form parsers live in `src/server/validation/`, because a `"use server"` file may export only async functions.
- Validation has two stages: the Zod parser in `src/server/validation/` checks only payload shape and size caps (failing with `invalid_request`); business rules and their limits live in the domain validator (e.g. `validateEventDraft` in `src/domain/rubric.ts`), which returns the specific codes.
- Server code takes `EventStatus` and `EventRole` from `src/domain`, not from the Prisma enums.
- Authorization goes through `requireUser()` and `requireEventRole(eventId, roles)` in `src/server/auth.ts`. Never write ad hoc role checks.
  - `requireEventRole` takes the raw `eventId: unknown` and validates it as a cuid itself. A malformed ID, a missing event, and a missing role all get the same 404 via `notFound()`, so event IDs can't be probed. `notFound()` throws: never wrap these calls in try/catch.
  - `requireUser()` uses `auth.protect()`: signed-out page requests redirect to sign-in; signed-out Server Actions get a 401.
- Store timestamps in UTC and format them only in the UI.
- UI uses shadcn/ui components from `src/components/ui` and Tailwind classes; no new CSS files. Judge pages are mobile-first and must work at 375 px wide.
- Prettier with default settings (`.prettierrc.json` is `{}`). Line endings are forced to LF by `.gitattributes`.
- Commits follow Conventional Commits with the issue number, e.g. `feat(assignment): balance judge load (#12)`. TDD commits add `[RED]`, `[GREEN]`, or `[REFACTOR]` to the subject.
- Branches are `feat/<issue>-<slug>` or `fix/<issue>-<slug>`, one PR per issue, merged with a merge commit. Never squash: it erases the TDD history.
