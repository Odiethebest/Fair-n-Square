# Fair-n-Square

Judging platform for hackathons, demo days, and class showcases. Organizers build a weighted rubric and invite judges and teams; judges score their assigned teams on their phones; rankings normalize each judge's scores so winners don't depend on which judges a team drew.

- Product requirements and user stories: @docs/prd.md
- Setup and human-facing overview: README.md (not auto-loaded; not written yet, still the create-next-app boilerplate)

## Commands

- `npm run dev` — dev server at http://localhost:3000
- `npm run build` — production build
- `npm run lint`, `npm run format:check`, `npm run format` — ESLint and Prettier
- `npm run typecheck` — `next typegen`, then `tsc --noEmit`
- `npm test` — unit tests (fast, no database); `npm test -- <path>` runs one file
- `npm run test:integration` — server-layer tests in `tests/integration/` against the plain Postgres at `TEST_DATABASE_URL`, in a schema the run creates and drops; each test starts from an empty database. Fails if the variable is unset. `npm run test:integration -- <path>` runs one file
- `npm run test:watch` — Vitest watch mode
- `npx vitest run src/path/to/file.test.ts` — one test file
- `npx vitest run -t "test name"` — tests matching a name
- `npm run db:generate` — generate the Prisma client into `src/generated/prisma`
- `npm run db:migrate -- --name <name>` — create a Prisma migration

Copy `.env.example` to `.env` and fill it in before running the app or Prisma commands.

Integration tests need only a plain Postgres, with no Neon or Clerk. In CI, once the job has exported `TEST_DATABASE_URL` and installed dependencies:

```sh
DATABASE_URL_UNPOOLED="$TEST_DATABASE_URL" npm run db:generate
npm run test:integration
```

Planned (not set up yet; do not run):

- `npm run test:coverage` — unit + integration with coverage; CI fails below 70%
- `npm run test:e2e` — Playwright
- `npm run test:mutation` — Stryker on `src/domain`
- `npm run db:seed` — load the demo event

Before calling a task done, run `npm run typecheck`, `npm run lint`, and the tests that cover the change.

## Tech stack

- Next.js (App Router, Server Components, Server Actions) with TypeScript in strict mode
- Tailwind CSS and shadcn/ui
- PostgreSQL on Neon, accessed only through Prisma
- Clerk for sign-in; roles live in our database (see Architecture decisions)
- Zod for every input that crosses a trust boundary
- Vitest, fast-check, Stryker, Playwright
- GitHub Actions for CI; Vercel for preview and production deploys
- Stretch: Claude Agent SDK for AI-drafted team feedback

Exact versions are in package.json.

## Versions are newer than most training data

Next.js 16, React 19.3, Clerk 7, Prisma 7, Tailwind 4, and Vitest 5. Their APIs differ from older versions you may remember. Next.js ships version-matched docs in `node_modules/next/dist/docs/`; check them, or the installed package's types, before relying on memory. Specific differences already in this repo:

- **Next.js 16 middleware lives in `src/proxy.ts`**, not `middleware.ts`. It currently runs `clerkMiddleware()` with no route protection, so every route is public until protection is added there or checked in server code.
- **Route prop types are generated globals.** `LayoutProps<"/">` and `PageProps<...>` come from `next typegen`, which is why `typecheck` runs it before `tsc`.
- **Clerk 7** uses `<Show when="signed-in">` / `<Show when="signed-out">` (see `src/app/layout.tsx`) instead of the older `<SignedIn>` / `<SignedOut>`.
- **Tailwind 4 runs through a Turbopack loader** (`@tailwindcss/turbopack` in `next.config.ts`). There is no PostCSS config. Theme tokens live in `@theme` in `src/app/globals.css`.

## Architecture

Three layers. Dependencies point one way: `src/app` → `src/server` → `src/domain`.

- `src/domain/` — pure TypeScript rules: rubric math, judge assignment, normalization, ranking, anomaly flags, event status transitions. No imports from Next.js, Prisma, Clerk, or `src/server`. No `Date.now()` or `Math.random()`; pass time and seeds in as arguments.
- `src/server/` — the only code that touches the database. Every action and query follows the same order: authenticate → authorize (event role, except the two cases listed under Security) → validate with Zod → call the domain → read or write with Prisma → return a DTO.
- `src/app/` — routes and UI. Server Components load data through `src/server/queries`. Use Client Components only where interaction needs them (scoring form, progress board polling).
- `src/lib/` — dependency-free helpers shared by config and app code, outside the three layers, with no imports from Next.js, Prisma, Clerk, or the rest of `src/`. `security-headers.ts` builds the CSP and `Referrer-Policy`, and `next.config.ts` imports it by relative path; change the policy there.

Routes:

- `/events` — events I belong to, in any role
- `/events/new` — create an event (any signed-in user)
- `/events/[eventId]/manage/...` — organizer: setup, invites, assignments, progress, results
- `/events/[eventId]/judge` and `/events/[eventId]/judge/[teamId]` — judge: assigned teams, scoring form
- `/events/[eventId]/team` — team: project details, released results
- `/join/[token]` — accept an invite
- `/api/events/[eventId]/progress` — organizer-only JSON for the polling progress board

### Database (Prisma 7 + Neon)

- The datasource URL is set in `prisma.config.ts`, not in `schema.prisma`, as Prisma 7 requires. The CLI (migrations) uses the direct connection `DATABASE_URL_UNPOOLED`.
- At runtime the app uses the pooled `DATABASE_URL` through `@prisma/adapter-neon`. The shared client is `db` in `src/server/db.ts`; only `src/server` may import it.
- The client is generated to `src/generated/prisma/`. That folder is gitignored and has no postinstall hook, so run `npm run db:generate` after a fresh clone or a schema change, before code that imports the client will typecheck or build. Import it from `@/generated/prisma`, not `@prisma/client`.
- Prisma can't express `CHECK` constraints. Add one by hand to a migration created with `npm run db:migrate -- --name <name> --create-only`, then apply it with `npm run db:migrate`; Prisma leaves it alone in later migrations. The `EventMember` and `Invite` team rules in `20261203193138_add_judging_models` are written this way.

### Architecture decisions

1. Next.js full stack on Vercel with no separate API server: one deploy target and a preview per PR.
2. Live progress by polling about every 5 seconds instead of WebSockets: Vercel functions don't hold sockets, and a few seconds of delay is fine for judging.
3. Clerk handles identity only. Roles are per event (`EventMember`), so a user can organize one event and judge another, and authorization can be tested without Clerk.
4. Business rules are pure functions in `src/domain`, so they can be built test-first and checked with property-based and mutation tests.
5. Expected failures are returned as values (`{ ok: false, error }`). Throw only for programmer errors.

## Domain model

- **Event** — status `DRAFT → JUDGING → CLOSED → RELEASED`, plus `CLOSED → JUDGING` to reopen. Has `judgesPerTeam` (k, default 3) and an integer score scale (default 1–10).
- **Criterion** — name and integer weight; an event's weights sum to 100. The rubric can change only in `DRAFT`.
- **EventMember** — `(eventId, userId, role)`, unique per event, user, and role; role `ORGANIZER | JUDGE | TEAM`. `teamId` names a team in the same event and is set exactly when the role is `TEAM` (a database `CHECK`), so a TEAM member belongs to one team.
- **Team** — name, unique within its event; optional description, table number (text, display only), and demo URL (shown as a link, never fetched by the server).
- **Conflict** — a judge–team pair that the judge or the organizer declared (`declaredBy` is `JUDGE` or `ORGANIZER`); at most one per pair in an event.
- **Assignment** — a judge–team pair with a comment and `submittedAt` (null until submitted); at most one per pair in an event. Each `Score` row stores an integer, with at most one row per criterion for an assignment.
- **Invite** — event, role, and a team exactly when the role is `TEAM` (a database `CHECK`); a random token stored only as a hash (`tokenHash`, unique); expires (`expiresAt`); revocable (`revokedAt`); reusable until it expires or is revoked.
- **References and deletes:** a judge is referenced by their JUDGE `EventMember` row (`judgeId`), not by the Clerk `userId`, so queries filter with `judge: { userId }`. Composite foreign keys keep every `teamId` and `judgeId` in the same event as the row that names it. Deleting an event deletes all of its rows. Deleting a team deletes its TEAM members, invites, conflicts, assignments, and their scores; deleting a judge's membership deletes their conflicts, assignments, and scores.
- **Checks the database doesn't make:** server code must make these before writing. The member a `judgeId` points at has role `JUDGE` (the foreign key proves only that it is a member of the same event). A score's criterion belongs to the assignment's event (`Score` has no `eventId`, so its foreign key proves only that the criterion exists). A score within the event's scale is a domain rule in `src/domain`.

## Domain rules

These are product decisions and the source of truth for `src/domain`. Ask before changing any of them.

- **Weighted score** of an assignment = Σ(weight × score) / 100, on the event's scale.
- **Assignment, hard rules:** every team gets exactly k distinct judges; never a conflicted judge; if a team has fewer than k eligible judges, return an error that names it and never under-assign silently.
- **Assignment, soft rules:** spread load evenly (with no conflicts, max load − min load ≤ 1). Same input and seed give the same output. Re-running only fills gaps left by removed judges or new teams; existing assignments of active judges stay put.
- **Normalization:** for each judge, z = (weighted score − that judge's mean) / that judge's population standard deviation, over the judge's submitted assignments. If all of a judge's submitted weighted scores are equal (max === min, including a judge with one submission), all of that judge's z-scores are 0. Check this by equality, not by comparing the standard deviation to 0, because floating-point rounding can leave a tiny nonzero standard deviation for equal scores. A team's score is the mean z over its submitted assignments; a team with no submissions is unranked.
- **Invariant (property-tested):** adding a constant to every score from one judge, or multiplying them all by a positive constant, leaves every team's score unchanged.
- **Ranking:** team score, descending; ties go to the higher mean weighted score; if still tied, teams share the rank (1, 1, 3). Scores within 1e-9 count as equal.
- **Anomaly flags:** missing (assignment not submitted); flat (a judge with 3 or more submissions that all have the same weighted score); outlier (a weighted score that differs from the mean of at least 2 other judges on the same team by 30% or more of the scale range). Thresholds are named constants.
- **Locking:** judges can edit their own submission only while the event is `JUDGING`.
- **Visibility:** organizers see everything in their event. Judges see only their assigned teams and their own scores. Before `RELEASED`, teams see only their own team details. After `RELEASED`, all members see the ranking, and each team also sees its own per-criterion averages and comments. Judge names are never shown to teams. Nobody sees another event's data.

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

## Testing strategy

- **Strict TDD** for everything in `src/domain` and for authorization rules, one acceptance criterion at a time:
  - RED: write only the test for the current criterion and run it. It must fail on an assertion, not on a syntax or import error. Then stop for review.
  - GREEN: write the minimum code to pass. Do not edit tests. Do not implement later criteria.
  - REFACTOR: improve the code without changing behavior; all tests stay green.
- **Unit tests** (`src/**/*.test.ts`, next to the code): domain functions, with fast-check properties for assignment, normalization, and ranking. Compare floating-point values with a tolerance. `npm test` only picks up `src/**/*.test.ts`, in the `node` environment.
- **Integration tests** (`tests/integration/`, run with `npm run test:integration`): server actions and queries against a real Postgres, never a mocked database. Every action has tests showing that each non-permitted role, and members of other events, are rejected. Only Clerk identity is stubbed: call `signInAs(userId)` from `tests/integration/clerk-stub.ts`. Zod, `requireEventRole`, Prisma, and `notFound()` stay real.
- **E2E tests** (planned; `e2e/`): one happy path per role. The organizer sets up and assigns, a judge scores on a mobile viewport, and a team sees results after release.
- **Targets** (planned): at least 70% coverage overall (enforced in CI), aiming for 90% or more in `src/domain`; mutation score of 80% or more for `src/domain`.
- Build test data with the factories in `tests/factories.ts`. Each integration test starts from a clean database.

## Security (OWASP Top 10)

- **Broken access control** is the main risk here. Every action and query calls `requireEventRole`, with two exceptions that call only `requireUser()`: `createEvent`, because the event doesn't exist yet, and `listMyEvents` (the `/events` list), because it spans events. `listMyEvents` takes no client input and filters every row by the session's `userId`. Don't copy either pattern elsewhere. Never trust an `eventId`, `teamId`, or role sent by the client: check that the resource belongs to the event and that the user holds the role. Middleware only redirects signed-out users and is never the authorization layer (CVE-2025-29927 showed it can be bypassed). Keep results hidden until `RELEASED`, enforced on the server.
- **Injection:** use Prisma only, never `$queryRawUnsafe`. Validate every input with Zod. Team descriptions and judge comments are untrusted, so never render them with `dangerouslySetInnerHTML`.
- **Cryptographic failures and secrets:** secrets live only in environment variables, never in code or logs. Only `NEXT_PUBLIC_*` variables reach the browser, so no secret ever gets that prefix. Invite tokens are random (at least 128 bits), stored hashed, expiring, and revocable.
- **Security misconfiguration:** set security headers (CSP, `frame-ancestors`, `Referrer-Policy`) in `next.config`; never return stack traces in production.
- **Vulnerable and outdated components:** commit the lockfile, run `npm audit` in CI, and ask before adding a dependency.
- **Authentication failures:** Clerk owns sign-in. Check the session on the server for every request. No custom password code.
- **Integrity and SSRF:** production deploys only from `main` after CI passes. The server never fetches URLs that teams or judges supplied.
- **Logging:** log authorization denials and edits rejected by locking, without secrets or personal data.
- **AI feature (stretch):** treat judges' notes as untrusted input that may contain prompt injection. The agent gets read-only tools scoped to one team and writes drafts only. Nothing reaches a team until an organizer approves it.

## Definition of Done

- The issue's acceptance criteria are covered by tests, and CI is green.
- Every new action or query calls `requireEventRole` (except the two cases listed under Security), validates input with Zod, and has a test proving unauthorized roles are rejected.
- No secrets in code, logs, or client bundles.
- Judge screens checked at 375 px.
- The PR description includes AI disclosure (approximate % AI-generated, tools used, what the humans reviewed) and a C.L.E.A.R. review.
- CLAUDE.md is updated if the work produced a new convention or rule.

## Do / Don't

Do:

- Put every scoring, assignment, and visibility rule in `src/domain`, with tests, before wiring it to the UI.
- Read the scale and weights from the event's rubric.
- Ask when an acceptance criterion is ambiguous instead of guessing.
- Update `.env.example` whenever you add an environment variable.

Don't:

- Import Prisma, Clerk, or Next.js in `src/domain`.
- Edit or weaken a test to make it pass.
- Read, print, or modify `.env` or `.env.local`.
- Run destructive database commands (`prisma migrate reset`, `prisma db push --force-reset`) or edit a merged migration. Create a new migration instead.
- Show judge identities to teams, or results before release.
- Fetch URLs that teams or judges supplied.

## Workflow

- Use Explore → Plan → Implement → Commit for every issue. Read the relevant code first without editing. Plan in plan mode; plans are saved to `docs/plans/`. Implement one plan step at a time and commit each step.
- Acceptance criteria live in the GitHub issue as Given/When/Then. Reference the issue in commits and PRs.
- One task per session. State lives in issues, plans, and commits, so `/clear` between tasks is safe.
- Explore notes go in `docs/explore/<issue>-<slug>.md`, plans in `docs/plans/`, and session exports in `docs/hw4/sessions/` (HW4) or `docs/hw5/sessions/` (HW5). Session exports are evidence: never edit or reformat them.

## HW5: custom skill and MCP

Ziqi and Yunhong each do HW5 separately in this repo, and each person's work is graded on its own. The graded evidence includes each skill's v1 → v2 history, so how a run went matters as much as its result.

- Before touching HW5 files, work out whose HW5 the session is for, and ask if the conversation doesn't make it clear. Never edit, move, or reuse the other person's skill, tags, MCP server, or evidence.
- Ziqi's HW5 keeps its current paths, because the submitted PDF links to them: the `/fix-issue` skill in `.claude/skills/fix-issue/`, the tags `skill-v1` and `skill-v2`, the `playwright` server in `.mcp.json`, and the files in `docs/hw5/` (grading map `docs/hw5/README.md`, screenshots in `docs/hw5/screenshots/`).
- Anyone else's HW5 goes in `docs/hw5/<name>/` (for example `docs/hw5/yunhong/`): grading map, retrospective, run reviews, and screenshots. A new skill gets its own name, its tags start with the person's name (for example `yunhong-skill-v1`), and a new MCP server gets its own name in `.mcp.json`.
- Session exports from both people go in `docs/hw5/sessions/`, with the person's name in the file name.
- Don't edit any `SKILL.md` unless its owner asks. When asked to review a skill, first list its problems with evidence from the session exports, and change the file only after the user picks which problems to fix.
- Every change to a skill gets an entry in the `CHANGELOG.md` next to it: Problem → Evidence (session file and what happened) → Change.
- Each person writes their own retrospective. Suggest structure and fix grammar only; add no experiences or claims that aren't in the draft or in that person's notes (Ziqi's are `docs/hw5/notes-ziqi.md`).

## Lessons learned

Append a dated, one-line rule whenever Claude repeats a mistake or a retro produces a new rule.

- 2026-11-19: Format a new test file with `npx prettier --write <file>` before the RED review, so GREEN never has to touch the test.
- 2026-11-19: docs/hw4/sessions/ and docs/plans/ are evidence: never edit or reformat them, and run `/export` before `/compact`.
- 2026-11-19: settings.json `ask` rules don't override the permission mode; in auto mode a commit can go through without a prompt, so check the mode before letting Claude commit.
- 2026-11-19: Setup or chore work still gets an issue first, so every commit and branch can reference one.
- 2026-11-19: Native Claude Code builds on macOS and Linux (2.1.117 and later) have no Glob/Grep tools; search with Read and read-only shell commands. Part 3 on Windows also searched through Bash.
- 2026-11-19: Some of this file describes what the repo doesn't have yet: shadcn/ui isn't installed (use plain Tailwind), and there is no CI.
- 2026-11-19: Clerk's sign-up page has a bot check, so a human creates test users through the Clerk Backend API; never give Claude the secret key.
- 2026-11-20: Claude can't see what happens outside its session (merges, deleted files, pushes from a terminal); tell it, and run `git status -sb` before reporting ahead or behind counts.
- 2026-11-20: Use `git --no-pager` for diff and log, and check `git status -sb` after every push to confirm it landed.
- 2026-11-20: When a new property test passes on its first run, temporarily break the implementation to prove the test can fail, revert, and say so in the commit; don't fake a RED.
- 2026-11-20: Ranking ties use a 1e-9 tolerance, which isn't transitive; this is known and accepted, so don't "fix" it without changing the rule.
