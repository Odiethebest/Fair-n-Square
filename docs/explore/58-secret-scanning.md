# Explore: #58 Block secrets before commit and in CI, and add CodeQL

2026-12-06 · Explore phase · Issue #58 · Branch `chore/58-secret-scanning` from `main` at 976d45f

## Findings

1. No `.githooks/` folder exists, and `core.hooksPath` isn't set in this clone. The Claude Code hooks (`.claude/hooks/`, #51) are a different mechanism and stay as they are.
2. The repo is public and owned by a personal account (`gh repo view`), so CodeQL code scanning is free. `github/codeql-action` is at v4 (v4.39.5).
3. gitleaks v8.30.1 is the latest release (2026-03-21). The SHA-256 of `gitleaks_8.30.1_linux_x64.tar.gz` matches the release's `checksums.txt`: `551f6fc8…f2470eb`. `gitleaks git --pre-commit --staged` scans staged changes; `gitleaks git .` scans the history; `--redact` hides the secret in the output.
4. The `gitleaks/gitleaks-action` action needs a license key for organization accounts. CI runs the CLI release directly instead: pinned, checksum-verified, no key, no third-party action.
5. **Not done locally:** Claude Code's auto-mode safety check blocked running the downloaded gitleaks binary over the repo history, so there's no local baseline scan. The first CI run is the baseline. The issue's local check (a staged throwaway secret is blocked) is left for a human, with steps in the PR.
6. The hook's "gitleaks missing" path was run locally (`PATH=/usr/bin:/bin sh .githooks/pre-commit`): it exits 1 with the install message.

## Decisions

1. **The hook fails closed** when gitleaks isn't installed: someone who turned it on expects every commit to be scanned. It says how to turn it off.
2. **CI scans the whole history,** not only the PR's commits: a secret pushed and later deleted is still in the history, and the repo is small. It's a job in `CI`, so it gates production deploys like the other checks.
3. **CodeQL uses `security-extended`,** with `build-mode: none` (no build needed for JavaScript and TypeScript).
4. **No `.gitleaks.toml` yet:** only add allowlist entries if the first CI run finds false positives, each with a reason.
