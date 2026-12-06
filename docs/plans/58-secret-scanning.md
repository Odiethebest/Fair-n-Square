# Plan: #58 Block secrets before commit and in CI, and add CodeQL

Issue #58 · Branch `chore/58-secret-scanning` · Explore note: `docs/explore/58-secret-scanning.md`

Written in the session rather than saved by plan mode, so it has a descriptive name. The session ran autonomously at Yunhong's request.

## Steps

1. `.githooks/pre-commit` (executable): fail closed without gitleaks; otherwise `gitleaks git --pre-commit --staged --redact`. Check with shellcheck, and run the missing-gitleaks path.
2. `ci.yml`: a `secrets` job that downloads gitleaks 8.30.1, verifies its SHA-256, and scans the whole history with `--redact`. Check with actionlint.
3. `.github/workflows/codeql.yml`: PRs, pushes to `main`, and weekly; `javascript-typescript`, `build-mode: none`, `security-extended`; only `security-events: write`. Check with actionlint.
4. Docs: the gates and where they run in `docs/claude/security.md`; how to turn the hook on in CLAUDE.md and the README; the README's gates and CI tables.
5. Verify on the PR: `secrets` and CodeQL pass. If gitleaks finds a false positive, allowlist it in `.gitleaks.toml` with a reason.

## Manual check (human)

With gitleaks installed and `git config core.hooksPath .githooks`, stage a throwaway file with a secret-shaped string, try to commit, see it blocked, then unstage and delete the file.
