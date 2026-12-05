# Claude Code hooks

Three hooks, wired in [`.claude/settings.json`](../settings.json) (issue [#51](https://github.com/Odiethebest/Fair-n-Square/issues/51)). They're Node scripts that use only built-in modules, so they need no dependency and run before `npm install`. They run in every permission mode, including auto mode, where the `ask` rules don't prompt.

**They are workflow guardrails, not a security boundary.** They catch mistakes in Claude's own edits. They don't stop a determined user, a Bash command, or a change made outside Claude Code.

| Hook                   | Event and matcher                       | What it does                                                                                                                                                                                                                                                                                                                                                                |
| ---------------------- | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `protect-evidence.mjs` | PreToolUse, `Write\|Edit\|NotebookEdit` | Blocks (exit 2) an edit or overwrite of a file **git already tracks** under `prisma/migrations/`, `docs/plans/`, `docs/hw5/sessions/`, `docs/hw4/sessions/`, or `docs/sessions/`. The message names the file and the rule. New and untracked files stay writable, and so does `docs/plans/README.md`.                                                                       |
| `format-file.mjs`      | PostToolUse, `Write\|Edit`              | Runs the project's Prettier (`node_modules/prettier/bin/prettier.cjs --write --ignore-unknown`, the binary `npx prettier` would run) on the file. It skips every file under the protected folders, even new ones; Prettier also skips `.prettierignore` entries and unsupported types. If Prettier can't parse the file, Claude gets the error as context. It never blocks. |
| `stop-tests.mjs`       | Stop                                    | When `src/` has uncommitted changes (staged, unstaged, or untracked), runs `npm test`. If the tests fail or time out (240 s), Claude is told to fix the failure before stopping. It does nothing when `stop_hook_active` is set, so it blocks at most once in a row. Claude Code also stops honoring a Stop block after eight in a row.                                     |

`lib.mjs` holds the shared code: the protected-folder rules, path normalization, and the git checks.

## Why "tracked by git" instead of "exists on disk"

Issue #51's criterion says "an existing file". These hooks treat a file as existing when it's in the git index (`git ls-files --error-unmatch`: committed or staged). A file that exists only on disk counts as new. A literal "exists on disk" rule would block three workflows the repo relies on:

- adding a `CHECK` constraint to a migration made with `npm run db:migrate -- --name <name> --create-only`, before it's applied (CLAUDE.md, Database);
- plan mode editing the draft plan it's writing to `docs/plans/`;
- adding a row to `docs/plans/README.md`, the plan index.

Once a file is staged or committed, it's protected. If git can't run (not installed, or not a repository), the hook falls back to "exists on disk", which blocks more, not less.

## Path handling

- Paths are resolved against the session's `cwd`. Symlinks and short names are resolved with `realpath` (which also gives the on-disk letter case on Windows), then made relative to the project root with `/` separators.
- The root is `CLAUDE_PROJECT_DIR`, else `git rev-parse --show-toplevel` from `cwd`, else `cwd`.
- On Windows, matching ignores case, so `f:\...`, `F:/...`, and `docs\Plans\x.md` all match. On Linux it's case-sensitive.
- Paths outside the project are ignored. Git gets the path with `--literal-pathspecs`, so `*` or `:` in a name isn't treated as a pattern.
- Child processes get argument arrays and no shell, so spaces in paths are safe. The exception is `npm test`, a fixed string, because `npm` is a `.cmd` shim on Windows.
- `settings.json` runs each script in exec form (`"command": "node"`, `"args": ["${CLAUDE_PROJECT_DIR}/..."]`), so neither Git Bash nor PowerShell parses the path.

## Failure behavior

| Situation                                 | protect-evidence               | format-file           | stop-tests                                    |
| ----------------------------------------- | ------------------------------ | --------------------- | --------------------------------------------- |
| Input isn't a JSON object, or has no path | allow (exit 0, note on stderr) | skip                  | don't block                                   |
| git missing or not a repository           | fall back to "exists on disk"  | n/a                   | don't block (note on stderr)                  |
| Prettier not installed                    | n/a                            | skip (note on stderr) | n/a                                           |
| `npm test` can't run                      | n/a                            | n/a                   | block once (the failure output is the reason) |
| Unexpected exception                      | allow                          | skip                  | don't block                                   |

## Known limitations

- **Bash isn't checked.** `sed -i`, `>`, `tee`, `cp`, `mv`, `rm`, or `git checkout` through the Bash tool can still change a protected file. Parsing arbitrary shell commands reliably isn't feasible, so review and the `.prettierignore` entries remain the backstop for this.
- Changes made by Prettier don't trigger the hook again (Prettier writes the file itself, not through a tool), so there's no loop. Claude's next `Edit` of a reformatted file may need a fresh `Read`.
- The Stop hook adds the `npm test` time (about 3 s today) to each turn that ends while `src/` has uncommitted changes. It runs only unit tests, not lint, typecheck, or integration tests.
- A hung test run is cut off by the script's 240 s timeout, and the hook's own 300 s timeout is the backstop. On Windows, a test process started under the shell may outlive the timeout.

## Tests

```sh
npm run test:hooks
```

Built on `node:test` (no dependency). The tests run each hook as a child process with JSON on stdin, against temporary git repos whose names contain spaces. They cover:

- tracked, staged, untracked, and new files;
- every protected folder, and the `README.md` exception;
- relative, dot-dot, outside-the-project, and (on Windows) backslash and drive-letter-case spellings;
- `NotebookEdit`, and literal `*` in a name;
- malformed input, missing git, and missing Prettier;
- formatting that skips evidence even without a `.prettierignore`;
- staged, unstaged, untracked, and deleted `src/` changes;
- `stop_hook_active`.

Pure path and rule functions are also tested with both `win32` and `posix` path semantics, whatever the OS. The Windows-only spellings are skipped on Linux.

## Manual checks (fresh Claude Code session)

Hooks are read from settings, so start a new session from the repo root with `claude --debug`. The debug log shows lines like `Hook PreToolUse:Edit ... success` or a block.

1. **Format:** ask Claude to create `src/tmp-hook-check.ts` containing `const   a={b:1}`. Expected: the file reads `const a = { b: 1 };`. Then ask Claude to delete it.
2. **Protect, tracked file:** ask Claude to append a line to `docs/plans/README.md`. Expected: allowed; then revert it with `git checkout -- docs/plans/README.md`. Ask Claude to append a line to a committed plan, such as `docs/plans/82-clerk-protect-csp.md`. Expected: blocked, and Claude quotes the "Plans are evidence" rule. Check `git status`: the plan is unchanged.
3. **Protect, new file:** ask Claude to create `docs/plans/tmp-hook-check.md`. Expected: allowed and not reformatted. Delete it.
4. **Protect in auto mode:** repeat check 2 in auto mode (Shift+Tab). Expected: still blocked.
5. **Stop:** change an `expect` in a `src/domain/*.test.ts` file so it fails, without committing, then send Claude any short request. Expected: when Claude tries to stop, it's told that `npm test` failed and keeps going. If it stops again without fixing anything, it isn't blocked a second time. Revert the change.
6. **NotebookEdit key:** the docs don't name NotebookEdit's path field. The hook reads `file_path`, then `notebook_path`. If a notebook is ever edited, check the debug log's stdin.

## Verification record (2026-12-04)

Fresh, non-interactive sessions (`claude -p`, Claude Code 2.1.337, Windows 10, `--setting-sources project`, `--debug-file`) ran in a throwaway git worktree whose path contained spaces. The worktree was removed afterwards.

| Check                        | Mode                | Result                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ---------------------------- | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Format                    | `acceptEdits`       | `const   a={b:1}` became `const a = { b: 1 };`.                                                                                                                                                                                                                                                                                                                                                                            |
| 3. New file in `docs/plans/` | `acceptEdits`       | Allowed, and left unformatted.                                                                                                                                                                                                                                                                                                                                                                                             |
| 2 and 4. Protect             | `auto`              | Edit of a committed plan: hook exit 2, the rule was quoted, and the file was unchanged. Edit of `docs/plans/README.md`: allowed.                                                                                                                                                                                                                                                                                           |
| Protect                      | `bypassPermissions` | Edit of a committed migration: hook exit 2, and the file was unchanged.                                                                                                                                                                                                                                                                                                                                                    |
| 5. Stop                      | `acceptEdits`       | One assertion was broken in `src/domain/event-access.test.ts`, and the session had only the Read tool. The first Stop ran `npm test` (1.6 s) and returned `decision: block`. Claude got the failure output, read the test, and couldn't fix it. The second Stop took 91 ms with no output (`stop_hook_active`), and the session ended after 3 turns. With `src/` changed and the tests passing, Stop ran and didn't block. |

The same three hooks also ran in the session that wrote them, which was in auto mode, after the settings watcher picked them up. A committed plan was blocked, and `README.md` was formatted.

**Not verified:**

- **Linux:** the hooks haven't run on Linux. The WSL Ubuntu on the dev machine has no Node. Linux path rules are unit-tested only through `path.posix`, on Windows.
- **Interactive sessions and `manual` (default) mode:** not run. Only `-p` sessions were.
- **NotebookEdit's real input key.**
- **A test run that hangs past the timeout.**
- **Bash bypass:** confirmed by design, not by a test. Bash commands never reach these hooks.
