# Plan: #109 Give `VERCEL_TOKEN` only to the steps that run the Vercel CLI

Issue #109 (follow-up from #105) · Branch `chore/109-vercel-token-steps` (worktree `/private/tmp/fair-n-square-issue-42`, from `main` ed71683) · Explore note: `docs/explore/109-vercel-token-steps.md`

Approved by Ziqi on 2026-12-05. Written in the session: plan mode's file for this session is `bubbly-tinkering-mochi.md`, which is #43's committed plan, so the plan was shown in the chat and saved here instead.

## Context

`deploy.yml`'s `preview` and `production` jobs set `VERCEL_TOKEN`, `VERCEL_ORG_ID`, and `VERCEL_PROJECT_ID` in the job's `env:`, so every step can read the token: `npm ci` (install scripts), the CLI install, `prisma generate`, `prisma migrate deploy`, and the app build. The token can read every Vercel environment's variables. The explore note found that only `vercel pull` and `vercel deploy` call the Vercel API; once `vercel pull` has run, `vercel build` reads `.vercel/` and needs no token (from the CLI source; the PR's preview run confirms it).

## Decisions

1. `vercel build` gets no token. If the preview run fails at Build with an auth error, give that step the token and say so in the PR.
2. The token always travels with the two IDs, and only on the `vercel pull` and `vercel deploy` steps.
3. A text-parsed test in the style of `.github/tests/ai-review.test.mjs`, with no YAML dependency, written first (RED) against today's file.
4. Out of scope: `npm ci --ignore-scripts`, and the variables `vercel pull` writes to `.vercel/`.

## Steps (one commit each)

0. **docs [plan 0/3]:** the explore note, this plan as `docs/plans/109-vercel-token-steps.md`, and its row in `docs/plans/README.md` (written in the session, because plan mode reused #43's file name).
1. **[RED] test [plan 1/3]:** `.github/tests/deploy.test.mjs`, which reuses the `job()`/`step()` text helpers from `ai-review.test.mjs` (copied, since that file exports nothing):
   - The workflow-level `env:` and each job's `env:` hold no `VERCEL_TOKEN` (fails today).
   - In `preview` and `production`: exactly one `vercel pull` step and one `vercel deploy` step, each with `VERCEL_TOKEN`, `VERCEL_ORG_ID`, and `VERCEL_PROJECT_ID` from `secrets.*` in its own `env:`; no other step names `secrets.VERCEL_TOKEN`; no `--token` anywhere (fails today).
   - The Build step runs `vercel build` without `db:generate`, and a separate earlier step runs `npm run db:generate` (fails today for `preview`).
   - Run `npm run test:hooks`: the new tests fail on assertions, not on parse errors. Any check that passes on its first run gets a temporary mutation to prove it can fail, noted in the commit.
2. **[GREEN] workflow [plan 2/3]:** in `.github/workflows/deploy.yml`, remove both jobs' `env:`, add step-level `env:` to the pull and deploy steps, split `preview`'s Build into "Generate the Prisma client" and "Build" (as in production), and update the comments (keep "never pass --token"). Don't edit the test. `npm run test:hooks`, `format:check`.
3. **docs [plan 3/3]:** `README.md` Deploys (a bullet naming which steps get the token and why `vercel build` doesn't); `docs/claude/security.md` (one line under Integrity); `CLAUDE.md`'s `test:hooks` line adds "the deploy workflow's token scope" (a shared file, so tell Yunhong in the PR); the explore note's Results; the `security-reviewer` sub-agent on the diff (required, because a workflow changed).

## Verification

- Locally: `npm run test:hooks`, `format:check`, and `lint`. `typecheck` and the unit tests are unaffected but run anyway.
- On the PR, only when Ziqi asks to push: the `Deploy` run's `preview` job passes and the PR shows "View deployment".
- After the merge: the `Deploy` run on `main` deploys production. If it fails, fix it and re-run that run.
