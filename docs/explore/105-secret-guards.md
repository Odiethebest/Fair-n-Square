# Explore: #105 Close the gaps from the secret-leak audit

2026-12-05 · Explore phase · Issue #105 · Branch `chore/105-secret-guards` from `main` at 3a775d4

## The audit, before this issue

- No secret in the working tree or in the history (251 commits on every branch, tag, and stash). Regex scans covered Clerk, Anthropic, OpenAI, GitHub, Neon, Vercel, AWS, Google, and Slack formats, private keys, JWTs, and Postgres URLs with a password. Every hit was a placeholder (`USER:PASSWORD`, `postgres:postgres`, `sk_test_replace_me`) or the build's fake publishable key for `example.clerk.accounts.dev`. Output was masked, since session exports are public.
- `CI`'s `secrets` job (gitleaks over the whole history) passed on 3a775d4. GitHub secret scanning and push protection are on, with no alerts.
- Only `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` reaches the browser. The local `.next/static` build contains the name `CLERK_SECRET_KEY` (Clerk's error text) and no key.
- The screenshots under `docs/hw4/` and `docs/hw5/` and the HW5 PDF show no secret.

## Findings

1. **gitleaks 8.30.1's default rules miss two of our formats.** One random sample per format, made in the scratchpad and never printed:

   | Sample                                                                                             | Default rule that caught it                      |
   | -------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
   | `CLERK_SECRET_KEY="sk_test_…"`, `sk_live_…`, a bare `sk_test_…`                                    | `stripe-access-token` (Stripe uses the prefixes) |
   | Neon `DATABASE_URL` (`postgresql://neondb_owner:npg_…@ep-…neon.tech/neondb`), with or without name | **none**                                         |
   | `PGPASSWORD=npg_…`                                                                                 | `generic-api-key`                                |
   | `ANTHROPIC_API_KEY=sk-ant-api03-…AA`                                                               | `anthropic-api-key`                              |
   | `CLAUDE_CODE_OAUTH_TOKEN=sk-ant-oat01-…`                                                           | **none**                                         |
   | `VERCEL_TOKEN=…`, `NEON_API_KEY=napi_…`, `CLERK_WEBHOOK_SECRET=whsec_…`                            | `generic-api-key`                                |
   | `github_pat_…`                                                                                     | `github-fine-grained-pat`                        |

   The two misses are the Neon database URL and the AI review's OAuth token.

2. **A prototype `.gitleaks.toml` closes both** (scratchpad, not committed): `[extend] useDefault = true` plus a Postgres-URL rule whose secret is the password, and a rule for `sk-ant-oat01-` and `sk-ant-ort01-`. Without `--config`, `gitleaks dir` loaded it from the scanned folder and caught all 12 samples. The repo's own placeholders `USER:PASSWORD` (`.env.example`) and `postgres:postgres` (`ci.yml`) were findings until an allowlist on those two passwords; URLs with no password (`postgres@localhost`, `build-placeholder@localhost`) never were. With the allowlist, `gitleaks git .` over the history (188 commits with a diff; every non-merge commit on any branch is in `main`'s history) found nothing.
3. **gitleaks finds the config on its own.** With no `--config`, it reads `<source>/.gitleaks.toml`. The pre-commit hook and the `secrets` job both scan `.`, so a config at the repo root needs no change to either.
4. **Claude Code's deny rules** (`.claude/settings.json`) cover `Read` and `Edit` of `./.env` and `./.env.local` only. Not covered: `.env.*.local` (Next.js, `vercel env pull --environment`), `.vercel/` (`vercel pull` writes `.vercel/.env.<environment>.local`), iCloud copies such as `.env 2`, ~~and Bash (`cat .env`, `printenv`, `env`)~~ (wrong for file paths: see "Checked while implementing"), and commands that print the environment (`printenv`, `env`). Session exports in `docs/sessions/`, `docs/hw4/sessions/`, and `docs/hw5/sessions/` are committed to this public repo, so a secret that Claude prints can be published. A `Read(./.env.*)` rule would also block `.env.example`, which Claude must edit when it adds a variable.
5. **`deploy.yml` still has `workflow_dispatch`.** #55's decision 4 added it for the first production deploy, before `CI` existed, and planned a follow-up PR to remove it once #53 merged. #53 merged in 41abcd3. A manual run deploys production after format, lint, typecheck, and unit tests, but skips the integration tests and gitleaks. The README describes it in two places.
6. No `actionlint` or `shellcheck` on this machine. Prettier parses the YAML, and the PR's own runs of `CI` and `Deploy` check the workflows.

## Decisions

1. **`.gitleaks.toml` extends the defaults** with the two prototype rules, `postgres-url-with-password` and `anthropic-oauth-token`. Its allowlist holds only the two placeholder passwords, each with its reason.
2. **CI tests the rules.** A step in the `secrets` job makes one random sample of each format with `openssl rand`, scans it with the repo's config, and fails unless both rule IDs report it. Nothing secret-shaped is committed.
3. **The deny rules name files, not `.env.*`,** so `.env.example` stays readable. Bash deny rules catch only the common commands (Claude Code matches Bash rules by prefix), so the pre-commit hook stays the backstop for session exports.
4. **Remove the manual deploy.** To redeploy production, re-run the latest `Deploy` run on `main`; its `tip` job still checks that the commit is the tip of `main`.
5. **The AI review job stays as it is.** #56 decided to document its token risk and leave the workflow; Ziqi kept that decision on 2026-12-05.

## Checked while implementing

- **Step 2, in Claude Code 2.1.337.** The session picked up the new deny rules in `settings.json` at once.
  - Read and Write of `.env.probe.local`, `.env 9`, and `.vercel/probe.txt` were denied ("File is in a directory that is denied by your permission settings"). A path that matches no rule got "File does not exist", and `.env.example` stayed readable.
  - Claude Code also checks the paths in Bash commands against the Read and Edit rules. These were all denied, though no Bash rule names them: `head -1 .env.probe.local`, `ls` with those paths, `cp` onto `.env.probe.local`, and a `printf` redirect into it. So finding 4's "Bash isn't covered" was wrong for file paths in this version, and the old `Read(./.env)` rule probably blocked `cat .env` already.
  - The Bash rules still matter for commands that name no file (`printenv`, `env`, `vercel pull`) and as a fallback for other versions. `printenv` and `env` weren't run, because if a rule didn't apply, they would print this machine's environment into the session.
- **After the security-reviewer sub-agent's review.**
  - Finding 3's "needs no change" no longer holds. The check used `--config` while the history scan relied on discovery, so the scan could lose the rules with the check still green. The hook and the scan now name `.gitleaks.toml` too.
  - The check also requires a default rule (`github-pat`), so dropping `useDefault = true` fails it.
  - The deny rules gained `.env.development`, `.env.production`, `.env.test`, `env -…`, `export`, and `set`.
