# Explore: #51 Claude Code hooks: format files, protect evidence, run tests

2026-12-04 · Explore phase · Issue #51 · Read on branch `fix/82-clerk-protect-csp` (nothing under `.claude/` differs from `origin/main` at e1e48f8)

## Summary

`.claude/settings.json` has permission rules and `plansDirectory`, and no `hooks` key. `.claude/settings.local.json` (gitignored) has MCP settings only. No `.claude/hooks/` folder exists. Node 22.14, npm 10.9, and Git 2.46 are installed, and Prettier is a dev dependency, so all three hooks can be Node scripts that use only built-in modules.

## Confirmed findings

1. **Permissions to keep as they are:** `allow` (npm run, npm test, vitest, read-only git, git add), `ask` (npm install, db:migrate, git commit, git push), `deny` (`.env` read and edit, force push, `rm -rf`, `curl`, destructive Prisma commands). `npm run *` already allows a new `npm run test:hooks`.
2. **Prettier skips files in `.prettierignore` even when it gets an explicit absolute path.** `prettier --check --ignore-unknown` passed on `docs/plans/README.md` (whose table isn't Prettier-formatted, so the file must have been skipped), on `migration_lock.toml` and `LICENSE` (unknown types), and on paths written as `F:\...` and `f:/...`. So the PostToolUse hook can pass every edited file to Prettier, and evidence folders stay untouched without extra code.
3. **`npm test` takes about 3 s** (147 tests, 7 files), so a Stop hook that runs it costs little.
4. **Conflicts between the literal acceptance criterion and documented workflows:**
   - CLAUDE.md says to add a `CHECK` constraint "by hand to a migration created with `--create-only`". That migration file exists on disk before Claude edits it.
   - Plan mode may write a plan to `docs/plans/` and then edit it while planning.
   - `docs/plans/README.md` is the index, and its rule is "Add a row when a new plan is committed".
   - A rule that blocks every file that exists on disk would block all three. A rule that blocks only files git already tracks would allow all three and still protect committed migrations, plans, and exports.
5. **Hook protocol** (from https://code.claude.com/docs/en/hooks, read through a docs subagent):
   - Stdin JSON has `cwd` and `hook_event_name`; PreToolUse and PostToolUse add `tool_name` and `tool_input`; Stop adds `stop_hook_active`. `tool_input.file_path` is always absolute for Write and Edit.
   - PreToolUse exit 2 blocks the call, and Claude sees stderr.
   - Stop blocks with `{"decision":"block","reason":"..."}` on stdout and exit 0. Claude Code also overrides a Stop block after eight in a row.
   - PostToolUse can't block. Exit 0 stderr isn't shown to Claude, and `additionalContext` is.
   - On Windows, shell-form commands run in Git Bash, or in PowerShell when Git Bash is missing. The exec form (`"command": "node", "args": ["${CLAUDE_PROJECT_DIR}/..."]`) avoids both shells, and its path "needs no quoting".
   - `timeout` is in seconds; the default is 600.
   - MultiEdit isn't in the current tools reference.
6. **Not confirmed in the docs:** NotebookEdit's path key (probably `notebook_path`), whether a PreToolUse block applies in auto and bypass modes, and the exec form with `node` (the docs show only `powershell.exe`). The manual checks in the plan cover all three.
7. **Lint scope:** `eslint.config.mjs` doesn't ignore `.claude/`, so `npm run lint` will lint the hook scripts. `vitest.config.mts` includes only `src/**/*.test.ts`, so hook tests need their own runner.

## Gaps

- **Bash can still edit protected files** (`sed -i`, `>`, `cp`, `mv`). The issue covers edits through the edit tools only. A dependable Bash guard would need to parse shell commands.
- `docs/hw4/sessions/` and `docs/sessions/` are evidence too (CLAUDE.md, `.prettierignore`), but the issue doesn't list them.
