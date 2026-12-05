# Explore: #55 Vercel preview deploys for PRs and production deploys from `main`

2026-12-04 · Explore phase (read-only) · Issue #55 · Branch `chore/55-vercel-deploys` from `main` at fc6fcf5

## Summary

The repo has no `.github/workflows/`, no `vercel.json`, no GitHub secrets, and no Vercel project link, so nothing deploys yet. Each deploy will be built in GitHub Actions with the Vercel CLI (`vercel pull`, `vercel build`, `vercel deploy --prebuilt`). Vercel never returns Secret-type variables to `vercel pull`, so the build in the runner can't see the real `DATABASE_URL`, but a clean-checkout build showed that it doesn't need it. It only needs a non-empty value, so placeholders work, and the deployment reads the real values from Vercel at runtime. Production waits for the `CI` workflow (#53, not merged yet). Until #53 lands, a temporary manual trigger allows one bootstrap deploy, which the user chose knowing it breaks one acceptance criterion.

## What ran

All checks ran on `main` at fc6fcf5, in a throwaway `git worktree` in the session scratchpad, with no `.env` and none of the app's variables set in the shell. Node 26.5.0, npm 11.17.0.

| Check                                                                                  | Result                                                                                                                                                                           |
| -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm ci`                                                                               | Installs. npm 11.17 skips `prisma@7.10.1`'s preinstall script (`npm warn allow-scripts`); `prisma generate` still works afterwards                                               |
| `npx prisma generate`, no `DATABASE_URL_UNPOOLED`                                      | Fails: `PrismaConfigEnvError: Cannot resolve environment variable: DATABASE_URL_UNPOOLED` (from `env()` in `prisma.config.ts`)                                                   |
| `npx prisma generate` with a placeholder `DATABASE_URL_UNPOOLED`                       | Passes; it doesn't connect                                                                                                                                                       |
| `npm run build` with only a (fake) `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`                 | Fails at "Collecting page data": `src/server/db.ts:9` throws `DATABASE_URL is not set` when `/events` loads `src/server/queries/events.ts`                                       |
| `npm run build` with that key and a placeholder `DATABASE_URL`, no `CLERK_SECRET_KEY`  | Passes. All 5 routes are `ƒ (Dynamic)`, so no page queries the database at build time                                                                                            |
| `grep` of `.next/` after that build                                                    | The placeholder URL appears nowhere; server chunks read `process.env.DATABASE_URL` at runtime. The publishable key is inlined (5 files), as `NEXT_PUBLIC_*` variables always are |
| `npm view vercel version`; latest releases of `actions/checkout`, `actions/setup-node` | `vercel` 68.6.0; `actions/checkout` v7.0.1; `actions/setup-node` v7.2.0                                                                                                          |
| `gh repo view`, `gh secret list`, `gh variable list`                                   | The repo is public, the About box has no homepage, and there are no secrets or variables                                                                                         |

## What exists

- `package.json`: `build` is `next build`. There's no `postinstall`, so the generated client (`src/generated/prisma/`, gitignored) has to be generated before every build. No `engines` field. Next 16.4.6.
- `prisma.config.ts` loads `dotenv/config` and reads `DATABASE_URL_UNPOOLED` with `env()`, which throws if the variable is missing. `prisma migrate deploy` uses the same config, so the production migration step needs the real direct URL.
- `src/server/db.ts` throws at module load when `DATABASE_URL` is empty. That check is the only reason the build needs a value. At runtime the client uses the pooled URL through `@prisma/adapter-neon`.
- `next.config.ts` builds the CSP in `headers()` from `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and throws if it's missing or malformed. The policy is fixed at build time, so each build needs its environment's real publishable key. That key is a public `NEXT_PUBLIC_*` variable, which Vercel always stores as Config, so `vercel pull` returns it.
- `src/lib/security-headers.ts`: `script-src` and `connect-src` allow only `'self'`, the Clerk Frontend API host, and Clerk telemetry. Vercel's preview toolbar (from `vercel.live`) will be blocked on previews, which only adds a console error. #82 (Yunhong's) already tracks a blocked Clerk script.
- `.gitignore` already ignores `.vercel` and `.env*`, so `vercel pull`'s files in the runner can't be committed.
- `README.md` says "Live app: not deployed yet" and lists #55 in the CI/CD table and as "planned" in the architecture diagram. `.env.example` has the four app variables; this issue adds no app variable.
- Ownership (#37): `.github/workflows/deploy.yml` is Ziqi's; `ci.yml` (#53) is Yunhong's. `vercel.json` isn't listed; it's new and only affects deploys.

## What the Vercel docs say

From `vercel.com/docs`, read through a web-fetch agent on 2026-12-04, and the `deployments-cicd` and `env-vars` skills of the Vercel plugin:

- `vercel build` uses Preview variables by default and Production variables with `--prod`, and should follow `vercel pull`. The docs don't say whether it runs the install command itself. We'll see on the first run.
- `--prebuilt`: "System Environment Variables will be missing at build time." The app doesn't read any `VERCEL_*` variable (`grep` of `src/`, `next.config.ts`, `prisma/`). The docs don't say outright that prebuilt deployments get the project's variables at runtime. The first preview checks it, because `/events` queries the database.
- Secret-type variables (the default for a non-interactive add to Production or Preview) are "never read back", and `vercel pull` doesn't write Production or Preview Secrets.
- `vercel.json` `{ "git": { "deploymentEnabled": false } }` turns off automatic Git deployments for all branches.
- New projects start with Standard Protection, which protects every deployment except the production domains. Hobby projects can turn Vercel Authentication off. Protection Bypass for Automation is on every plan.
- The CLI reads `VERCEL_TOKEN`, `VERCEL_ORG_ID`, and `VERCEL_PROJECT_ID` from the environment. Pass the token that way, not as `--token`. Pin the CLI version.

## Decisions (from the session)

1. **Build in Actions.** Each deploy runs `npm ci`, `npm run db:generate`, `vercel build`, and `vercel deploy --prebuilt` in the runner. The build gets placeholder values for `DATABASE_URL` and `DATABASE_URL_UNPOOLED`, with a comment explaining why. The real URLs reach the app only at runtime, from Vercel. The user picked this over building on Vercel (which would upload the source and need `prisma generate` in a `buildCommand`).
2. **Previews use a new shared Neon `preview` branch**, made from the development branch. Each preview deploy runs `prisma migrate deploy` against it, so a PR with a migration gets a working preview, and neither person's own dev branch is touched. If a PR's migration changes after it has been applied there, reset the `preview` branch from its parent in Neon.
3. **Vercel Authentication is off for previews**, so Yunhong can open previews when she reviews and #61 can run against them without a bypass secret. The app's Clerk sign-in still applies.
4. **Temporary manual trigger for the first production deploy.** Production normally deploys when `CI` passes on a push to `main`, but `CI` (#53) isn't merged yet, so the user chose a `workflow_dispatch` trigger for a bootstrap deploy. This breaks the AC "A push to `main` deploys to production only after the `CI` workflow (#53) passes on that commit" until the trigger is removed. The PR and the issue have to say so, and a follow-up PR removes the trigger once #53 has merged.

## What the acceptance criteria need

| AC                                                                       | Change                                                                                                                                                                                                                                          | How to check it                                                                                               |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Every PR gets a preview, and the PR shows its URL                        | `.github/workflows/deploy.yml`, `pull_request` job: pull Preview settings, build, migrate the `preview` branch, deploy. The job uses a GitHub environment `preview` whose URL is the deployment URL                                             | The #55 PR itself runs it (a `pull_request` workflow runs from the PR branch): the PR shows "View deployment" |
| Production only after `CI` passes on that commit; `migrate deploy` first | Same file: `workflow_run` on `CI` completed, only for `success` on a push to `main`; checks out `head_sha`; builds with `--prod`, runs `prisma migrate deploy`, then deploys with `--prod`. Plus the temporary `workflow_dispatch` (decision 4) | After merge: a manual run from `main`. After #53 merges: a push to `main` deploys only once `CI` is green     |
| Vercel's own Git deploys are off                                         | `vercel.json` with `git.deploymentEnabled: false`                                                                                                                                                                                               | No Vercel bot comment or Vercel-created deployment on the PR; every deployment in Vercel comes from the CLI   |
| Previews use the development branch, never production                    | Vercel's Preview `DATABASE_URL` and the `preview` GitHub environment's `DATABASE_URL_UNPOOLED` point at the Neon `preview` branch. Production's are set only in Vercel Production and the `production` environment                              | Human setup checklist below; the workflow never mixes the two environments' secrets                           |
| Secrets only in GitHub and Vercel, never in the repo or logs             | Secrets reach steps through `env:` from `secrets.*` (masked); the CLI reads `VERCEL_TOKEN` from the environment; no `--token`, no `set -x`, nothing prints `.vercel/.env.*`                                                                     | Read the workflow logs of the first runs. `.env.example` needs no change: no new app variable                 |
| Production URL in the README and the About box                           | README "Live app" line and the CI/CD and architecture sections; `gh repo edit --homepage` after the first production deploy                                                                                                                     | After the bootstrap deploy                                                                                    |

## Human setup (Ziqi), needed before the workflow can run

1. **Neon:** a `production` branch (#37), and a `preview` branch made from the development branch (decision 2). Copy each one's pooled and direct connection strings.
2. **Vercel project** on the Hobby account. Importing the repo in the dashboard starts a Git deploy at once, which fails because no client is generated. Either create the project with `npx vercel@68.6.0 link` from a terminal, or import it, let that deploy fail, and disconnect Git under Settings → Git. Framework preset Next.js, Node.js 26.x.
3. **Vercel environment variables:**
   - Production: `DATABASE_URL` (Secret, production pooled URL), `CLERK_SECRET_KEY` (Secret), and `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` (Config). For now both Clerk keys come from the development instance (#37).
   - Preview: `DATABASE_URL` (Secret, `preview` pooled URL), and the same two Clerk keys.
   - `DATABASE_URL_UNPOOLED` isn't needed on Vercel; only Actions uses it.
4. **Vercel settings:** Deployment Protection → Vercel Authentication off (decision 3). Optionally, turn off the Vercel Toolbar for previews, so the CSP doesn't log errors.
5. **Vercel token:** a token scoped to the account, with an expiry after the course ends.
6. **GitHub repository secrets:** `VERCEL_TOKEN`, `VERCEL_ORG_ID`, and `VERCEL_PROJECT_ID` (the last two are in `.vercel/project.json` after `vercel link`).
7. **GitHub environments:**
   - `production`: deployment branches limited to `main`, and the secret `DATABASE_URL_UNPOOLED` (the production direct URL).
   - `preview`: the secret `DATABASE_URL_UNPOOLED` (the `preview` direct URL).
   - The repo is public, so environment branch rules are free.

## Risks and open points

- **`VERCEL_TOKEN` is a repository secret,** so a workflow on a PR branch could use it to deploy to production. Only the two collaborators can push branches, and fork PRs get no secrets (the preview job also skips PRs from forks). The production database URL is safer, because only `main` can use the `production` environment.
- **Order of production deploys.** If two pushes land close together, `CI` for the older commit can finish last. The production job should check that `head_sha` is still the tip of `main` and skip the deploy if it isn't. A `production` concurrency group that doesn't cancel runs keeps two deploys from overlapping.
- **Migrations run before the new code goes live.** The job builds first, so a broken build migrates nothing. A migration must still work with the version that's already running. If the deploy fails after the migration, rerunning the job is safe: `migrate deploy` skips migrations that are already applied.
- **Clerk's development instance on `*.vercel.app`.** Expected to work (development instances aren't tied to a domain), and production will show Clerk's development banner. Check sign-in on the first preview, including the redirect back from the Account Portal.
- **`vercel build` and install:** if it runs `npm install` itself, the job installs twice. This costs time and nothing else. Check the first run's log.
- **Stale worktrees** from earlier sessions are still registered: `/private/tmp/fair-n-square-issue-39` and `/private/tmp/fair-n-square-issue-50`. Both of their PRs have merged. They're outside this issue, so they were left alone.
