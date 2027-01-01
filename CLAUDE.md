# Fair-n-Square

Judging platform for hackathons, demo days, and class showcases. Organizers build a weighted rubric and invite judges and teams; judges score their assigned teams on their phones; rankings normalize each judge's scores so strict or lenient judges have less influence on who wins.

- Product requirements and user stories: @docs/prd.md
- C.L.E.A.R. review: definition and how we apply it: @docs/claude/clear-review.md
- Setup and human-facing overview: README.md (not auto-loaded): features, architecture diagram, setup from a fresh clone, test and CI commands, and the Claude Code setup. Update it when a planned item it lists lands.

## Commands

- `npm run dev` — dev server at http://localhost:3000
- `npm run build` — production build
- `npm run lint`, `npm run format:check`, `npm run format` — ESLint and Prettier
- `npm run typecheck` — `next typegen`, then `tsc --noEmit`
- `npm test` — unit tests (fast, no database); `npm test -- <path>` runs one file
- `npm run test:integration` — server-layer tests in `tests/integration/` against the plain Postgres at `TEST_DATABASE_URL`, in a schema the run creates and drops; each test starts from an empty database. Fails if the variable is unset. `npm run test:integration -- <path>` runs one file
- `npm run test:coverage` — unit and integration tests in one run (`vitest.coverage.config.mts`), measuring `src/domain`, `src/server`, and `src/lib`; fails below 70% lines. Needs `TEST_DATABASE_URL`. The HTML report is in `coverage/` (gitignored)
- `npm run test:watch` — Vitest watch mode
- `npm run test:e2e` — Playwright tests in `e2e/` (`playwright.config.ts`): builds the app and starts it on port 3100 with `DATABASE_ADAPTER=pg` on `E2E_DATABASE_URL`, migrates that database, and signs in to the E2E Clerk instance with `@clerk/testing`. Needs the four `E2E_*` variables (`.env.example`) and `npx playwright install chromium` once. Locally the HTML report is in `playwright-report/` (gitignored); CI writes none, because it records Clerk token URLs
- `npm run test:mutation` — Stryker (`stryker.config.mjs`, #66): mutates `src/domain` and runs the unit tests against each change; fails below an 80% mutation score. About 10 seconds, no database. The HTML report is in `reports/mutation/` (gitignored). Not in CI
- `npm run test:hooks` — tests for the Claude Code hooks in `.claude/hooks/` (`node:test`, temp git repos, no database), for the sub-agent definitions in `.claude/agents/`, and for the AI review workflow's tool rules and token guard, the deploy workflow's token scope, and the E2E workflow's secret scope (`.github/tests/`)
- `npx vitest run src/path/to/file.test.ts` — one test file
- `npx vitest run -t "test name"` — tests matching a name
- `npm run db:generate` — generate the Prisma client into `src/generated/prisma`
- `npm run db:migrate -- --name <name>` — create a Prisma migration
- `npm run db:seed` — rebuild the demo event (`prisma/seed.mts`): deletes the event with the fixed demo ID and creates it again, and touches no other event. Needs `SEED_USER_ID` (your own Clerk user ID) in `.env`; that user gets the organizer, judge, and team roles

Copy `.env.example` to `.env` and fill it in before running the app or Prisma commands.

Turn on the secret-scanning pre-commit hook once per clone: install gitleaks (`brew install gitleaks`), then run `git config core.hooksPath .githooks`. It blocks a commit whose staged changes contain a secret-shaped string, and it also blocks when gitleaks isn't installed. CI scans the whole history with gitleaks (the `secrets` job), and `.github/workflows/codeql.yml` runs CodeQL.

CI (`.github/workflows/ci.yml`, workflow name `CI`) runs on every PR and every push to `main`, with one job each for `format:check`, lint, typecheck, `npm test`, `test:hooks`, the integration tests against a Postgres service, `test:coverage` (uploads the `coverage-report` artifact), `npm audit --audit-level=high`, and gitleaks over the git history (`secrets`). It needs no secrets. `package.json` overrides `effect` to 3.22.1 because Prisma 7.10.1 pins a version with a high advisory; drop the override once Prisma ships a fixed `@prisma/config`.

E2E (`.github/workflows/e2e.yml`, workflow name `E2E`, #61) runs `npm run test:e2e` on every PR from this repo and every push to `main`, against a Postgres service; fork PRs skip it. Only its test step gets the secret `E2E_CLERK_SECRET_KEY` and the variables `E2E_CLERK_PUBLISHABLE_KEY` and `E2E_ORGANIZER_EMAIL`, and Playwright records no traces or videos (a trace holds Clerk's cookies); `.github/tests/e2e.test.mjs` checks both.

Integration tests need only a plain Postgres, with no Neon or Clerk. In CI, once the job has exported `TEST_DATABASE_URL` and installed dependencies:

```sh
DATABASE_URL_UNPOOLED="$TEST_DATABASE_URL" npm run db:generate
npm run test:integration
```

Before calling a task done, run `npm run typecheck`, `npm run lint`, and the tests that cover the change.

### Writing shell commands that don't prompt

Most permission prompts come from how a command is written, not from what it runs (#94). The Bash tool already starts in the repo root.

- Don't prefix commands with `cd "<repo>" &&`, and don't `cd` into subfolders; use repo-relative paths. Claude Code always asks before a compound command that pairs `cd` with `git`, a write, an output redirect, or a relative file read (this repo denies `Read(./.env)`), even when every part is allowlisted.
- Keep each command simple enough for a rule in `.claude/settings.json` to match. Shell variables (`F=...; cat $F`), `$(...)`, `for` loops, and heredocs can't be checked against the allowlist, so they usually ask. Make several plain calls instead, in parallel when they're independent.
- Read and change files with Read, Edit, and Write. Search with plain `grep`, `find`, and `sed -n`. Don't use `python3`, `node -e`, `cat >>`, or `sed -i`: they ask, and the hooks don't see their edits.
- When a read-only command keeps prompting, add a narrow pattern to `permissions.allow` in `.claude/settings.json`. Never add interpreters, `npx *`, or `gh api *`. Pushes ask on purpose (the `ask` rules). Commits don't (#97): after a `[RED]` commit, Claude must stop for review on its own, because no prompt will stop it.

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
- `src/server/` — the only code that touches the database. Every action and query follows the same order: authenticate → authorize (event role, except the three cases listed under Security) → validate with Zod → call the domain → read or write with Prisma → return a DTO.
- `src/app/` — routes and UI. Server Components load data through `src/server/queries`. Use Client Components only where interaction needs them (scoring form, progress board polling).
- `src/lib/` — dependency-free helpers shared by config and app code, outside the three layers, with no imports from Next.js, Prisma, Clerk, or the rest of `src/`. `security-headers.ts` builds the CSP and `Referrer-Policy`, and `next.config.ts` imports it by relative path; change the policy there.

Routes:

- `/events` — events I belong to, in any role
- `/events/new` — create an event (any signed-in user)
- `/events/[eventId]/manage/...` — organizer: setup, invites, assignments, conflicts, progress, results
- `/events/[eventId]/judge`, `/events/[eventId]/judge/[teamId]`, and `/events/[eventId]/judge/conflicts` — judge: assigned teams, scoring form, own conflicts of interest
- `/events/[eventId]/team` — team: project details, released results
- `/join/[token]` — accept an invite
- `/api/events/[eventId]/progress` — organizer-only JSON for the polling progress board

### Database (Prisma 7 + Neon)

- The datasource URL is set in `prisma.config.ts`, not in `schema.prisma`, as Prisma 7 requires. The CLI (migrations) uses the direct connection `DATABASE_URL_UNPOOLED`.
- At runtime the app uses the pooled `DATABASE_URL` through `@prisma/adapter-neon`. The shared client is `db` in `src/server/db.ts`; only `src/server` may import it.
- `DATABASE_ADAPTER=pg` switches that client to `@prisma/adapter-pg` over TCP (`src/server/db-adapter.ts`), for the E2E tests' plain Postgres; any other value throws. Production and development leave it unset; never set it in Vercel.
- The client is generated to `src/generated/prisma/`. That folder is gitignored and has no postinstall hook, so run `npm run db:generate` after a fresh clone or a schema change, before code that imports the client will typecheck or build. Import it from `@/generated/prisma`, not `@prisma/client`.
- Prisma can't express `CHECK` constraints. Add one by hand to a migration created with `npm run db:migrate -- --name <name> --create-only`, then apply it with `npm run db:migrate`; Prisma leaves it alone in later migrations. The `EventMember` and `Invite` team rules in `20261203193138_add_judging_models` are written this way.

### Deploys

- `.github/workflows/deploy.yml` is the only way to deploy: a Vercel preview for every PR, and production when `CI` passes on a push to `main`. Vercel's Git deploys are off (`vercel.json`). Never run `vercel deploy` by hand.
- The build runs in Actions with placeholder database URLs, which must be set but are never used; deployments read the real ones from Vercel at runtime. So no page may query the database at build time: keep every route that reads data dynamic.
- Previews use the shared Neon `preview` branch, and each preview migrates it first. `npm run db:seed` never runs against production.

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

@docs/claude/domain-rules.md

@docs/claude/coding-conventions.md

@docs/claude/testing-strategy.md

@docs/claude/security.md

## Definition of Done

- The issue's acceptance criteria are covered by tests, and CI is green.
- Every new action or query calls `requireEventRole` (except the three cases listed under Security), validates input with Zod, and has a test proving unauthorized roles are rejected.
- No secrets in code, logs, or client bundles.
- Judge screens checked at 375 px.
- The PR description includes AI disclosure (approximate % AI-generated, tools used, what the humans reviewed) and a C.L.E.A.R. review.
- CLAUDE.md is updated if the work produced a new convention or rule.

@docs/claude/do-dont.md

## Workflow

- Use Explore → Plan → Implement → Commit for every issue. Read the relevant code first without editing. Plan in plan mode; plans are saved to `docs/plans/`. Implement one plan step at a time and commit each step.
- Acceptance criteria live in the GitHub issue as Given/When/Then. Reference the issue in commits and PRs.
- One task per session. State lives in issues, plans, and commits, so `/clear` between tasks is safe.
- Explore notes go in `docs/explore/<issue>-<slug>.md`, plans in `docs/plans/`, and session exports in `docs/hw4/sessions/` (HW4), `docs/hw5/sessions/` (HW5), or `docs/sessions/` (Project 3 work, named `<date>-<person>-<slug>.md`). Session exports are evidence: never edit or reformat them. `docs/README.md` indexes every folder; add new folders there.

## Hooks

`.claude/settings.json` runs three hooks from `.claude/hooks/` in every permission mode, including auto mode. They're workflow guardrails, not a security boundary. Details, limits, and manual checks are in `.claude/hooks/README.md`.

- **PreToolUse `protect-evidence.mjs`** (Write, Edit, NotebookEdit): blocks edits and overwrites of files git already tracks (committed or staged) under `prisma/migrations/`, `docs/plans/`, `docs/hw5/sessions/`, `docs/hw4/sessions/`, and `docs/sessions/`. New and untracked files stay writable, so a `--create-only` migration, a draft plan, and `docs/plans/README.md` can be edited. This is "tracked by git", not #51's literal "exists on disk".
- **PostToolUse `format-file.mjs`** (Write, Edit): runs the project's Prettier on the file, except anywhere under those folders.
- **Stop `stop-tests.mjs`**: when `src/` has uncommitted changes, runs `npm test` and, if it fails, tells Claude to fix it before stopping; it skips when `stop_hook_active` is set.
- **Bash isn't checked:** `sed -i`, redirects, `cp`, or `mv` can still change a protected file, so never use them on evidence or migrations.
- **Worktrees aren't covered by a session that moved into them:** the hooks resolve paths against `CLAUDE_PROJECT_DIR`, the folder the session started in. After a session started in the main checkout moves into a worktree (`EnterWorktree` or `cd`), committed evidence there isn't protected, Prettier doesn't format its files, and the Stop hook checks the main checkout's `src/`. This holds for worktrees under `.claude/worktrees/` too, because their paths match none of the protected folders. For parallel work, run `npm ci` in the worktree and start a new session there. Otherwise run `npx prettier --write` and the checks by hand, and never edit committed evidence in the worktree (#91).

## Sub-agents

- **`security-reviewer`** (`.claude/agents/security-reviewer.md`, #54): reviews a diff against the Security rules and reports each finding with `path:line`, rule, and fix, or "No findings". Use it before opening a PR that touches `src/`, `prisma/`, `next.config.ts`, `src/proxy.ts`, workflows, or `package.json`. Its tools are only Read, Grep, and Glob, because a sub-agent's `tools` can't limit Bash to read-only commands. So save the diff to a file first (for example `git --no-pager diff origin/main...HEAD` into your scratchpad), and pass the path, the range, the head commit, and, for another branch, a worktree at that head. From a terminal: `claude -p --agent security-reviewer -- "<the same inputs>"`. A test in `.claude/agents/tests/` keeps its tools read-only. Its report is input for the reviewer, not the independent C.L.E.A.R. review or a sign-off.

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

- 2026-11-19: Format a new test file with `npx prettier --write <file>` before the RED review, so GREEN never has to touch the test. (Since #51 the PostToolUse hook does this for files Claude writes with Write or Edit; run it by hand for files made another way.)
- 2026-11-19: docs/hw4/sessions/ and docs/plans/ are evidence: never edit or reformat them, and run `/export` before `/compact`.
- 2026-11-19: settings.json `ask` rules don't override the permission mode; in auto mode a commit can go through without a prompt, so check the mode before letting Claude commit.
- 2026-11-19: Setup or chore work still gets an issue first, so every commit and branch can reference one.
- 2026-11-19: Native Claude Code builds on macOS and Linux (2.1.117 and later) have no Glob/Grep tools; search with Read and read-only shell commands. Part 3 on Windows also searched through Bash.
- 2026-11-19: Some of this file describes what the repo doesn't have yet: shadcn/ui isn't installed (use plain Tailwind).
- 2026-11-19: Clerk's sign-up page has a bot check, so a human creates test users through the Clerk Backend API; never give Claude the secret key.
- 2026-11-20: Claude can't see what happens outside its session (merges, deleted files, pushes from a terminal); tell it, and run `git status -sb` before reporting ahead or behind counts.
- 2026-11-20: Use `git --no-pager` for diff and log, and check `git status -sb` after every push to confirm it landed.
- 2026-11-20: When a new property test passes on its first run, temporarily break the implementation to prove the test can fail, revert, and say so in the commit; don't fake a RED.
- 2026-11-20: Ranking ties use a 1e-9 tolerance, which isn't transitive; this is known and accepted, so don't "fix" it without changing the rule.
