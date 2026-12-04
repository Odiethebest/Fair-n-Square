# Plan: #55 Vercel preview deploys for PRs and production deploys from `main`

Issue #55 · Branch `chore/55-vercel-deploys` from `main` at fc6fcf5 · Explore note: `docs/explore/55-vercel-deploys.md` (c4b64e5).

## Context

Nothing deploys yet. #37 wants the app in production by 12/5 and a preview on every PR, so that reviewers (and #61's E2E tests) can open each change in a browser. #55 owns `.github/workflows/deploy.yml`. This plan adds that workflow and a `vercel.json`. Every deploy is built in GitHub Actions with the Vercel CLI and deployed as a prebuilt output. Vercel's own Git deploys are turned off.

## Decisions (approved by the user before planning; details in the explore note)

1. **Build in Actions:** `npm ci` → `npm run db:generate` → `vercel build` → `vercel deploy --prebuilt`. The build steps get placeholder `DATABASE_URL` and `DATABASE_URL_UNPOOLED`. The explore check showed the build needs only non-empty values, never inlines them, and doesn't need `CLERK_SECRET_KEY`. The real values reach the app at runtime, from Vercel.
2. **Previews use a shared Neon `preview` branch,** and each preview runs `prisma migrate deploy` against it.
3. **Vercel Authentication is off for previews** (a dashboard setting, human setup).
4. **A temporary `workflow_dispatch` trigger** makes the first production deploy possible before #53's `CI` workflow exists. It breaks one AC until it's removed. The PR and #55 say so, and a follow-up issue tracks the removal.

Added in this plan (my suggestion, part of what the user approves here):

- The real database URL appears in only one step per job: `prisma migrate deploy`. Every other step sees the placeholder.
- A manual production run also runs `format:check`, lint, typecheck, and unit tests before it deploys, as a stand-in for `CI` while the bypass exists. These checks need no database.
- Production skips the deploy when the commit is no longer the tip of `main`, so a slow `CI` run on an older commit can't overwrite a newer deploy.
- Versions are pinned: Vercel CLI `68.6.0`, Node `26`, `actions/checkout@v7`, `actions/setup-node@v7`. Tell Yunhong the Node version so #53's `ci.yml` matches.

## Steps

### Step 0: commit this plan

Add a #55 row to `docs/plans/README.md` linking this plan and the explore note. Commit: `docs(plans): plan for #55`.

### Step 1: turn off Vercel's Git deployments

New `vercel.json`:

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "git": { "deploymentEnabled": false }
}
```

Commit: `chore(deploy): turn off Vercel's Git deployments (#55) [plan 1/4]`

### Step 2: preview job

New `.github/workflows/deploy.yml`, named `Deploy`:

- `on: pull_request` (`opened`, `synchronize`, `reopened`). Top-level `permissions: contents: read`.
- Job `preview`:
  - `if:` the event is `pull_request` and the head repo is this repo (fork PRs get no secrets).
  - `environment: { name: preview, url: ${{ steps.deploy.outputs.url }} }`, so the PR shows "View deployment".
  - `concurrency: preview-<PR number>`, cancel in progress.
  - Job `env`: `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` from secrets. The CLI reads them from the environment; never pass `--token`.
  - Steps:
    1. `actions/checkout@v7` with `persist-credentials: false`.
    2. `actions/setup-node@v7`: Node 26, `cache: npm`.
    3. `npm ci`.
    4. `npm install -g vercel@68.6.0`.
    5. `vercel pull --yes --environment=preview`.
    6. `npm run db:generate`, then `vercel build`. Step `env` has placeholder `DATABASE_URL` and `DATABASE_URL_UNPOOLED` (`postgresql://build-placeholder@localhost:5432/unused`), with a comment pointing to the explore note.
    7. `npx prisma migrate deploy`, with `DATABASE_URL_UNPOOLED: ${{ secrets.DATABASE_URL_UNPOOLED }}` (the `preview` environment's secret). It runs after the build, so a broken build migrates nothing.
    8. `id: deploy`: `echo "url=$(vercel deploy --prebuilt)" >> "$GITHUB_OUTPUT"`.
  - No step prints `.vercel/.env.*`, and nothing uses `set -x`.
- Format the file with `npx prettier --write`.
- Commit: `chore(deploy): deploy a Vercel preview for every PR (#55) [plan 2/4]`
- **Needs the human setup** (explore note, "Human setup"): the Neon branches, the Vercel project and its variables, protection off, the three repository secrets, and the `preview` and `production` environments. Then push and open the PR as a draft. The preview job runs on the PR itself. See Verification.

### Step 3: production job

In the same file:

- Triggers:
  - `workflow_run: { workflows: [CI], types: [completed], branches: [main] }`.
  - `workflow_dispatch:`, with a comment that it's temporary (decision 4) and is removed once #53's `CI` is on `main`.
- Job `tip`. It runs when either:
  - the event is `workflow_run` with `conclusion == 'success'` and `event == 'push'`; or
  - the event is `workflow_dispatch` on `refs/heads/main`.

  It outputs `sha` (`workflow_run.head_sha`, or `github.sha` for a manual run) and `is_tip`: whether `gh api repos/$GITHUB_REPOSITORY/commits/main --jq .sha` equals that SHA. It uses `GH_TOKEN: ${{ github.token }}` and needs no checkout.
- Job `production`, which `needs: tip` and runs `if: needs.tip.outputs.is_tip == 'true'`:
  - `environment: { name: production, url: … }`. Only `main` can use it (human setup).
  - `concurrency: { group: production, cancel-in-progress: false }`.
  - Steps:
    1. Checkout `ref: ${{ needs.tip.outputs.sha }}`.
    2. Setup-node, `npm ci`, install the CLI.
    3. `vercel pull --yes --environment=production`.
    4. `npm run db:generate` (placeholder).
    5. Manual runs only: `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`.
    6. `vercel build --prod` (placeholders).
    7. `npx prisma migrate deploy` (the `production` environment's `DATABASE_URL_UNPOOLED`).
    8. `vercel deploy --prebuilt --prod`.
- When the `tip` check skips a deploy, the run log says why.
- Commit: `chore(deploy): deploy production from main after CI, with a temporary manual trigger (#55) [plan 3/4]`

### Step 4: docs

- `README.md`:
  - "Live app" gets the production URL (`<project>.vercel.app`; the user gives the project name after the human setup).
  - The CI/CD table: mark the #55 row done.
  - The architecture diagram: drop "(planned)" from the deploy edge.
  - New "Deploys" subsection:
    - how previews and production run;
    - the GitHub secrets and environments, and the Vercel variables (names only);
    - why the build uses placeholder URLs;
    - how to reset the Neon `preview` branch;
    - that the temporary manual trigger exists, and why.
- `CLAUDE.md` (shared; tell Yunhong in the PR), one short "Deploys" bullet under Architecture:
  - deploys go only through `.github/workflows/deploy.yml`, built in Actions;
  - never run `vercel deploy` by hand;
  - `npm run db:seed` never runs against production.
- Commit: `docs(deploy): document preview and production deploys (#55) [plan 4/4]`

### After the PR merges (outward actions; each one asked first)

1. `gh workflow run deploy.yml --ref main` for the bootstrap deploy, then watch the run.
2. `gh repo edit --homepage <production URL>` (the About box AC).
3. Open a follow-up issue: "remove the temporary `workflow_dispatch` from `deploy.yml` once #53 merges". Comment on #55 about the AC deviation and link that issue.

## Verification

- **Local, before each commit:** `npm run format:check`, `npm run lint`, `npm run typecheck`, and `npm test`. No app code changes, but CLAUDE.md requires them. There's no `actionlint` in the repo. GitHub parses the whole file on every PR run, so a syntax error in the production job also fails the preview run.
- **Preview, on the #55 PR:**
  - `Deploy / preview` is green, and the PR shows "View deployment".
  - The log shows `migrate deploy` applying migrations to the `preview` branch, or "No pending migrations".
  - Check whether `vercel build` ran its own install (explore risk).
  - If the build fails with `DATABASE_URL is not set`, the file `vercel pull` wrote has overridden the placeholder with an empty value. Stop and report it before changing `src/server/db.ts`.
- **Preview in the browser** (Playwright MCP; the user signs in themselves):
  - `/` loads, and sign-in through Clerk's Account Portal returns to the preview URL.
  - `/events` loads data, which shows the deployment reads `DATABASE_URL` from Vercel at runtime.
  - The console shows no CSP violation except `vercel.live` (if the toolbar is on), plus #82's script until Yunhong's fix merges.
- **Logs:** `gh run view <id> --log | grep -E 'postgres(ql)?://|sk_(test|live)_'` finds nothing.
- **Vercel:** every deployment's source is the CLI, and there are no Git deployments.
- **Production, after the bootstrap run:**
  - The same browser checks on the production URL.
  - Re-run the dispatch once: `migrate deploy` reports no pending migrations.
  - This is also the first real production environment for #82's "on production" check.
- **After #53 merges:** a push to `main` starts `Deploy` only when `CI` completes, and only a `success` deploys. Then the follow-up PR removes `workflow_dispatch`.

## Files

- New: `vercel.json`, `.github/workflows/deploy.yml`, this plan.
- Changed: `docs/plans/README.md`, `README.md`, `CLAUDE.md`.
- Not changed: `src/`, `prisma/`, `package.json`, `.env.example` (no new app variable).
