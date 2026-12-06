# Explore: #109 Give `VERCEL_TOKEN` only to the steps that run the Vercel CLI

2026-12-05 · Explore phase (read-only) · Issue #109 (follow-up from #105) · Branch `chore/109-vercel-token-steps`, from `main` at ed71683, in the worktree `/private/tmp/fair-n-square-issue-42`.

## Summary

In `.github/workflows/deploy.yml`, the `preview` and `production` jobs put `VERCEL_TOKEN`, `VERCEL_ORG_ID`, and `VERCEL_PROJECT_ID` in the job's `env:`, so every step can read the token, including `npm ci` (dependency install scripts), `npm install -g vercel@…`, `npm run db:generate`, `npx prisma migrate deploy`, and the app build. The token can read every Vercel environment's variables. Only `vercel pull` and `vercel deploy` call the Vercel API; `vercel build` reads what `vercel pull` wrote to `.vercel/`. The fix moves the three values from the jobs to those two steps in each job, and moves `npm run db:generate` out of the preview's Build step, as production already has it. No app code changes.

## What exists

- **`preview`** (PRs from this repo, environment `preview`): checkout → setup-node → `npm ci` → `npm install -g vercel@$VERCEL_CLI_VERSION` → "Pull the Preview settings and variables" (`vercel pull --yes --environment=preview`) → "Build" (`npm run db:generate` then `vercel build`, with placeholder DB URLs) → "Migrate the preview database" (`npx prisma migrate deploy` with the environment's `DATABASE_URL_UNPOOLED`) → "Deploy" (`vercel deploy --prebuilt`, URL to `$GITHUB_OUTPUT`).
- **`production`** (after `tip`, environment `production`): the same, except "Generate the Prisma client" is already its own step before "Build" (`vercel build --prod`), and "Deploy" runs `vercel deploy --prebuilt --prod`.
- **`tip`** uses only `github.token`; the workflow-level `env:` holds only `VERCEL_CLI_VERSION` and the placeholder URL.
- The comment on the preview job's `env:` says "The CLI reads these from the environment; never pass --token." #55's explore note made that choice (`docs/explore/55-vercel-deploys.md`).
- `.github/tests/ai-review.test.mjs` (#110) checks `ai-review.yml` by reading it as text, with no YAML dependency, under `npm run test:hooks` (`node --test` over `.github/tests/*.test.mjs`), which CI runs in its `hooks` job. Nothing tests `deploy.yml`.

## What each Vercel CLI command needs

- **Docs** (`vercel.com/docs/cli/global-options`): the CLI reads the token from `VERCEL_TOKEN` (or `--token`), and the project from `--project`, then `VERCEL_PROJECT_ID` (with `VERCEL_ORG_ID`), then `.vercel/project.json`. `vercel pull` stores the settings and variables "for offline use of `vercel build` and `vercel dev`" (`/docs/cli/pull`). The build page doesn't say whether it needs a token.
- **Source** (`vercel/vercel`, `packages/cli/src/commands/build/index.ts` and `util/projects/link.ts` on `main`, read 2026-12-05): `vercel build` reads `.vercel/project.json` (`readProjectSettings`, a file read) and loads `.vercel/.env.<target>.local` with dotenv. It calls the API only when the settings are missing (it then runs `pull`), with `--project` and no local link, or with `--deployment`. The workflow uses none of these, since `vercel pull` runs first. Not read: `doBuild` (in `@vercel-internals/cli-builder-integration`; the client isn't passed to it), `getRepoLink`, and the CLI entry point.
- The npm package `vercel@68.6.0` holds only a launcher that downloads a native binary, so its code can't be read locally. The source above is `main`, not the pinned 68.6.0.

| Step                                               | Calls the Vercel API | Needs the token                        |
| -------------------------------------------------- | -------------------- | -------------------------------------- |
| `npm ci`, `npm install -g vercel@…`, `db:generate` | No                   | No                                     |
| `vercel pull --yes --environment=…`                | Yes                  | Yes, and the IDs                       |
| `vercel build` (settings already pulled)           | No (from the source) | No; the preview run confirms it        |
| `npx prisma migrate deploy`                        | No                   | No                                     |
| `vercel deploy --prebuilt`                         | Yes                  | Yes; the IDs or `.vercel/project.json` |

## What the acceptance criteria need

| AC                                                                                                                                                 | Change                                                                                                   | How to check it                                                            |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| No job-level `env:` holds `VERCEL_TOKEN`; only the steps that run the Vercel CLI and need it get it; preview's `db:generate` leaves the Build step | Remove the jobs' `env:`; give the token and IDs to the pull and deploy steps; split preview's Build step | A new `.github/tests/deploy.test.mjs` under `npm run test:hooks`           |
| Check which steps need the token                                                                                                                   | `vercel build` gets none, from the source above                                                          | The PR's own preview run                                                   |
| A PR's preview still deploys and the PR shows its URL                                                                                              | —                                                                                                        | This PR's `Deploy` run (a `pull_request` workflow runs from the PR branch) |
| Production still deploys                                                                                                                           | —                                                                                                        | Only after the merge: the `Deploy` run on `main`; re-run it if a fix lands |
| The README's Deploys section says which steps get the token                                                                                        | README                                                                                                   | Read it                                                                    |

## Choices to make

1. **`vercel build` without the token.** The source says it needs none once `vercel pull` has run, and the app build is the step that runs the most dependency code. If the preview run fails at Build with an auth error, give that step the token and record why.
2. **The IDs travel with the token.** `vercel pull` needs them (there's no `.vercel/project.json` before it runs). `vercel deploy` could use the file that `vercel pull` wrote, but the variables hold the same values and keep the step independent of the file. `vercel build` gets neither, so the step that gets the token is exactly the step that calls the API.
3. **A test, text-parsed like `ai-review.test.mjs`.** It reads each job's steps and fails if the workflow or a job sets `VERCEL_TOKEN` in `env:`, if a step that doesn't run `vercel pull` or `vercel deploy` reads the token, if one of those steps lacks it, or if a step both builds and generates. Written first (RED against today's file), then the workflow change (GREEN). No YAML parser is added.
4. **Out of scope:** `npm ci --ignore-scripts` (the issue keeps it separate) and the variables `vercel pull` writes to `.vercel/` (build-time code needs them).

## Risks and limits

- **Production can't be checked before the merge.** The preview and production jobs make the same change in the same way, so a passing preview is good evidence; if production fails, fix it and re-run the `Deploy` run on `main`, as the README says.
- **No local workflow linter** (`actionlint` and `yamllint` aren't installed). The test reads the file, and GitHub rejects an invalid workflow when the PR runs.
- **Shared file:** `CLAUDE.md`'s `test:hooks` line names what `.github/tests/` checks, so it gains "and the deploy workflow's token scope". Tell Yunhong in the PR.

## Results (2026-12-05, after steps 0–3 and the security review)

The plan, [`109-vercel-token-steps.md`](../plans/109-vercel-token-steps.md), landed in four commits on `chore/109-vercel-token-steps`, with RED and GREEN separate for the workflow change. The security review's fixes followed as another RED/GREEN pair and a docs commit.

| Check                                       | Result                                                                                                       |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `npm run test:hooks`                        | RED: 77 tests, 71 pass, 4 fail (the new ones), 2 skipped as before. GREEN: 75 pass, 0 fail, 2 skipped        |
| `npm run format:check`, `lint`, `typecheck` | Pass                                                                                                         |
| `npm test`                                  | 16 files, 335 tests pass (no app code changed)                                                               |
| `security-reviewer` sub-agent               | On `git diff main...136cb14` (steps 0–2): the workflow change correct; two test gaps and one question, below |
| After the review fixes                      | `npm run test:hooks`: 82 tests, 80 pass, 2 skipped                                                           |

The security review, and what changed after it:

1. **Should fix: the token steps' scripts weren't pinned.** A step running `npm ci && vercel pull …`, or writing the token to `$GITHUB_ENV`, or passing `-t "$VERCEL_TOKEN"`, would have passed. The test now pins each token step's `run` exactly and its `env` to exactly the three variables, and allows `VERCEL_TOKEN` only as a step's env entry.
2. **Should fix: references outside the parsed parts were missed:** a new job, a flow-style `env:`, `toJSON(secrets)`, or a comment that ends a block early. The test now checks that the jobs are exactly `preview`, `tip`, and `production`, that all 12 `secrets.VERCEL_` references are inside token steps, and that nothing reads every secret; a comment no longer ends a block.
3. **Question: steps without the token can still plant code that a token step runs,** through `$GITHUB_PATH`, `$GITHUB_ENV`, or the global CLI. The CLI install and `vercel pull` now run before `npm ci`, and a test checks the order. Trade-off: `npm ci`'s install scripts can read the pulled `.vercel/.env.*.local`, which `vercel build` already exposes to the same code. Still open, and written in the workflow's header comment, README, and `security.md`: `vercel deploy` runs after `vercel build`; a separate deploy job given only the build output would close it.
4. **Outside the diff:** a `pull_request` workflow runs as written on the PR branch, so anyone who can push a branch can edit `deploy.yml` and read the preview job's secrets, unless the `preview` environment requires a reviewer. #55's explore note already records that only the two collaborators can push. A repository setting, not part of #109.

Each new check was proven by a mutation of `deploy.yml` (eight in all, listed in the RED commit), reverted after each run.

What happened along the way:

- **Two tests passed on the RED run**: production already generated the Prisma client in its own step, and nothing passed `--token`. A temporary mutation of production's Build step (`npm run db:generate` and `vercel build --prod --token "$VERCEL_TOKEN"`) made both fail, and was reverted with `git checkout` before the RED commit.
- **One branch couldn't run in RED**: "every other step gets no Vercel secret" runs only after the pull and deploy steps pass. After GREEN, adding `VERCEL_TOKEN` to preview's Build step made that test fail; it was reverted before the GREEN commit.
- **Plan mode's file** for the session was `bubbly-tinkering-mochi.md`, #43's committed plan, which is evidence. The plan was shown in the chat instead, approved, and saved as `109-vercel-token-steps.md`.

**The preview deploy works.** PR #118's first push got no runs at all, because #117 had merged and the PR conflicted with `main`. After the merge commit `766184d`, the `Deploy` run 47620959221 passed. Its `preview` job ran the CLI install, "Pull the Preview settings and variables", `npm ci`, "Generate the Prisma client", "Build", the migration, and "Deploy", in that order, and created the preview deployment for `766184d`. In the job's log, only "Pull the Preview settings and variables" and "Deploy" list `VERCEL_TOKEN`, `VERCEL_ORG_ID`, and `VERCEL_PROJECT_ID` in their env. "Build" lists none, so `vercel build` (CLI 68.6.0) needs no token once `vercel pull` has run.

Not verified here:

- **The production deploy**: only after the merge, in the `Deploy` run on `main`. It makes the same change as the preview job.
