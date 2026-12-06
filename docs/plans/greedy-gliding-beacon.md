# Plan: #105 Close the gaps from the secret-leak audit

Issue #105 · Branch `chore/105-secret-guards` from `main` at 3a775d4 · Explore note: `docs/explore/105-secret-guards.md`

## Context

A secret-leak audit on 2026-12-05 found no secret in the code or the history, but three gaps in the guards. The repo is public, so a secret is exposed the moment it is pushed:

1. gitleaks' default rules miss a Neon `DATABASE_URL` (a Postgres URL with a password) and a Claude OAuth token (`sk-ant-oat01-…`, the AI review's `CLAUDE_CODE_OAUTH_TOKEN`). These are the two secrets here that cost money or expose data.
2. Claude Code's deny rules cover only `.env` and `.env.local`, and only for Read and Edit. Session exports are committed, so anything Claude prints can be published.
3. `deploy.yml` still has #55's temporary `workflow_dispatch` production deploy, which skips the integration tests and gitleaks.

Out of scope: the AI review job's tools (#56's decision, kept by Ziqi on 2026-12-05).

## Steps (one commit each)

0. **Docs:** this plan, the explore note, and a row in `docs/plans/README.md`.
   `docs(security): explore note and plan for the audit follow-ups (#105)`

1. **`.gitleaks.toml`** at the repo root, from the scratchpad prototype:
   - `[extend] useDefault = true`.
   - `postgres-url-with-password`: regex `postgres(?:ql)?://[^:@/\s'"]+:([^@/\s'"]{6,})@`, `secretGroup = 1`, with an allowlist (`regexTarget = "secret"`) for the passwords `PASSWORD` (`.env.example`) and `postgres` (CI's throwaway service). The reason for each goes in a comment.
   - `anthropic-oauth-token`: `\bsk-ant-o[ar]t\d{2}-[A-Za-z0-9_-]{20,}` (access and refresh tokens).

   **`ci.yml`, `secrets` job:** a new step after the history scan. It writes one sample of each format with `openssl rand -hex` into `$RUNNER_TEMP` (no `tr | head`, which fails under `pipefail`), scans that folder with `--config .gitleaks.toml --redact --report-format json`, and uses `jq -e` to fail unless both rule IDs report it. The pre-commit hook and the history scan need no change, because gitleaks loads `./.gitleaks.toml` on its own.
   `chore(security): gitleaks rules for Postgres URLs and Claude OAuth tokens (#105)`

2. **`.claude/settings.json` deny rules,** added next to the existing `.env` rules:
   - `Read` and `Edit` of `./.env.*.local`, `./.env *` (iCloud copies such as `.env 2`), and `./.vercel/**`. Not `./.env.*`, because that would block `.env.example`.
   - `Bash(cat .env*)`, `Bash(printenv)`, `Bash(printenv *)`, `Bash(env)`, `Bash(vercel pull)`, `Bash(vercel pull *)`, `Bash(vercel env pull)`, `Bash(vercel env pull *)`.
   `chore(claude): deny reading every env file and printing the environment (#105)`

3. **`deploy.yml`:** remove the `workflow_dispatch` trigger and its comment, the `workflow_dispatch` branch of `tip`'s `if`, the `|| github.sha` fallback, and the "Check (manual runs only)" step. **README, Deploys:** delete the "Temporary manual trigger" bullet. Reword the "first deployment" bullet so it no longer depends on the manual run (the first deployment after a recreate is the production run from a push to `main`). Add: to redeploy production, re-run the latest `Deploy` run on `main`.
   `chore(deploy): remove the temporary manual production deploy (#105)`

4. **Docs:**
   - README: in "Secret scanning before commit", describe the custom rules. Update the `secrets` row of the CI table, and the Permissions row of the Claude Code table.
   - `docs/claude/security.md`: in the secrets bullet, say that session exports are public and what the deny rules block. In the secret-detection gate, add `.gitleaks.toml` and its CI self-test.
   - `docs/claude/do-dont.md`: "Read, print, or modify any env file except `.env.example`, or `.vercel/`."
   `docs(security): describe the new gitleaks and deny rules (#105)`

## Verification

- **Step 1:**
  - The 12 scratchpad samples are all findings with the repo config, and the placeholder file has none.
  - `gitleaks git .` from the repo root (no `--config`) finds nothing in the history.
  - Run the new CI step's script locally: it passes. Then run it with a copy of the config that drops one rule: it must fail. Record that in the commit, because a test that passes on its first run has to be shown it can fail.
  - In a throwaway git repo in the scratchpad, with `.githooks/pre-commit` and the config: staging a generated Neon URL blocks the commit.
  - This branch's own commits go through the real pre-commit hook.
- **Step 2:** harmless probe files (`.env.probe.local`, `.env 9`, `.vercel/probe.txt`, all gitignored):
  - Read on each is denied, and `cat .env.probe.local` is denied.
  - `.env.example` is still readable.
  - Delete the probes afterwards.
  - Don't test `printenv` or `env`: if the rule didn't apply, they would print this machine's environment into the session.
  - If the session doesn't reload `settings.json`, say so, and leave the check to a new session.
- **Step 3:** `grep workflow_dispatch .github` finds nothing. Prettier parses the YAML. The PR's `Deploy` preview run parses the workflow.
- **Before the PR:** `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:hooks`. Then stop: Ziqi pushes and opens the PR. On the PR, check that `CI` (including the new step) and `Deploy` preview pass.
