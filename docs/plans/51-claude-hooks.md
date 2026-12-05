# Plan: #51 Claude Code hooks: format files, protect evidence, run tests

Issue #51 · Branch `chore/51-claude-hooks` from `origin/main` (e1e48f8) · Explore note: `docs/explore/51-claude-hooks.md`

Written in the session rather than saved by plan mode, so it has a descriptive name. Status: **approved by Yunhong on 2026-12-04**, with decisions 1–3 accepted as recommended:

1. The baseline is files tracked by git. The difference from the issue's literal "existing file" is documented in `.claude/hooks/README.md` and CLAUDE.md.
2. `docs/hw4/sessions/` and `docs/sessions/` are protected too.
3. Shell-based modification is a known limitation, and the hooks are workflow guardrails, not a security boundary.

Yunhong also asked for the formatter never to modify protected evidence, so `format-file.mjs` skips the protected folders itself, not only through `.prettierignore`. The approval also said not to commit yet, so step 0's commit and the RED/GREEN commits per step have not been made.

## Context

Project 3 needs at least two hooks in `.claude/settings.json`: a PreToolUse or PostToolUse hook, and one that enforces quality. Today the file has only permission rules. Hooks run in every permission mode, including auto mode, where the `ask` rules don't prompt (CLAUDE.md lesson of 2026-11-19).

## Decisions

Recommended. Items 1–3 need approval before step 1.

1. **"Existing file" means tracked by git** (`git ls-files --error-unmatch`, which checks the index), not "exists on disk". This keeps three documented workflows working: adding a `CHECK` to a `--create-only` migration before it's applied, plan mode editing its own draft, and adding a row to `docs/plans/README.md`. Committed migrations, plans, and exports are still blocked. If git can't run, fall back to "exists on disk", which blocks more, not less.
2. **Also protect `docs/hw4/sessions/` and `docs/sessions/`.** CLAUDE.md and `.prettierignore` already call them evidence. If declined, the hook protects only the three folders the issue lists.
3. **Bash edits are out of scope.** The PreToolUse hook covers `Write`, `Edit`, and `NotebookEdit`. `sed -i` or a redirect through Bash bypasses it. This limitation goes in CLAUDE.md and the hooks README, and no fragile shell-command parser is added.
4. **`docs/plans/README.md` stays editable.** It's the index, not a plan.
5. **Run Prettier from the local install, not through `npx`.** Call `node node_modules/prettier/bin/prettier.cjs --write --ignore-unknown <file>` with an argument array. This is the same binary `npx prettier` would find, without a network lookup, a `.cmd` shim on Windows, or a shell. If Prettier isn't installed (a fresh clone before `npm install`), skip.
6. **Exec form in settings:** `"command": "node", "args": ["${CLAUDE_PROJECT_DIR}/.claude/hooks/<script>.mjs"]`. No shell is involved, so spaces in the path are safe and Git Bash, PowerShell, and Linux behave the same. If the manual check shows that exec form doesn't run, fall back to the shell form `node "${CLAUDE_PROJECT_DIR}/.claude/hooks/<script>.mjs"`.
7. **Hook tests use `node:test`** (built into Node 22), run by a new script `"test:hooks": "node --test \".claude/hooks/tests/*.test.mjs\""`. There's no new dependency, `vitest.config.mts` stays unchanged, and `npm test` stays limited to `src/`.
8. **Malformed input fails open.** Invalid JSON or a missing path ends the hook with exit 0 and a note on stderr. A hook that blocked every call on bad input would lock up the session, and the evidence folders keep two other guards: `.prettierignore` and review.

## Design

All scripts are ESM (`.mjs`) and use only `node:` modules. Child processes are started with `spawnSync` and argument arrays, never a shell. The one exception is `npm test`, a fixed string with nothing interpolated, because `npm` is a `.cmd` shim on Windows.

### `.claude/hooks/lib.mjs` (shared, pure where possible)

- `readInput()`: reads stdin, `JSON.parse` in try/catch, and returns the parsed object or `null`.
- `projectRoot(input)`: `CLAUDE_PROJECT_DIR`, else `git rev-parse --show-toplevel` run from `input.cwd`, else `input.cwd`. The docs say `cwd` follows `cd`, so it isn't trusted as the root.
- `toProjectPath(filePath, root)`:
  - `path.resolve(input.cwd ?? root, filePath)`, then `fs.realpathSync.native` when the path exists, so symlinks and 8.3 short names resolve.
  - `path.relative(root, abs)`. Return `null` for a path that starts with `..` or stays absolute (another drive).
  - Change `\` to `/`. On win32, compare in lower case, so `f:\` and `F:/` match and `docs\Plans\x.md` counts as `docs/plans/x.md`.
- `PROTECTED_RULES`: an array of `{ prefix, rule }`. Each `rule` is the text quoted in the block message:
  - `prisma/migrations/`: "Don't edit a merged migration; create a new one with `npm run db:migrate -- --name <name>` (docs/claude/do-dont.md)."
  - `docs/hw5/sessions/` (plus `docs/hw4/sessions/` and `docs/sessions/` under decision 2): "Session exports are evidence: never edit or reformat them (CLAUDE.md, Workflow)."
  - `docs/plans/`, except `docs/plans/README.md`: "Plans are evidence: never edit them; write a new plan instead (CLAUDE.md, Lessons learned 2026-11-19)."
- `isTracked(rel, root)`: `git --literal-pathspecs ls-files --error-unmatch -- <rel>`. Literal pathspecs stop `*` or `:` in a name from acting as patterns. Exit 0 means tracked; a spawn failure returns `undefined`, which triggers the fallback in decision 1.

### PreToolUse: `.claude/hooks/protect-evidence.mjs`

Matcher `Write|Edit|NotebookEdit`, timeout 10 s.

1. Read the input, then take `tool_input.file_path ?? tool_input.notebook_path`. If neither exists, exit 0.
2. Normalize the path. If it's outside the project or matches no rule, exit 0.
3. If the file is tracked (or exists on disk, when git fails), print `Blocked by .claude/hooks/protect-evidence.mjs: <path>. <rule>` to stderr and exit 2. Otherwise exit 0, so the file counts as new.

### PostToolUse: `.claude/hooks/format-file.mjs`

Matcher `Write|Edit`, timeout 30 s.

1. Read the input and take `tool_input.file_path`. Exit 0 if the path is missing, outside the project, or no longer on disk.
2. Find Prettier at `<root>/node_modules/prettier/bin/prettier.cjs`. A test can override this through the `FNS_PRETTIER_BIN` environment variable, so fixtures can use the repo's own Prettier. If Prettier is missing, exit 0.
3. Run `spawnSync(process.execPath, [bin, "--write", "--ignore-unknown", "--log-level=warn", abs], { cwd: root, timeout: 25000 })`. Prettier itself skips unsupported types, `.prettierignore` entries (the evidence folders), and `node_modules`.
4. If Prettier exits non-zero (for example on a syntax error), print `{"hookSpecificOutput":{"hookEventName":"PostToolUse","additionalContext":"Prettier could not format <rel>: <first 20 lines>"}}` and exit 0. The hook never blocks.
5. No loop: Prettier writes the file directly, not through a tool, so PostToolUse doesn't fire again.

### Stop: `.claude/hooks/stop-tests.mjs`

No matcher, timeout 300 s.

1. Read the input. If it's `null` or `stop_hook_active === true`, exit 0. That flag is the loop guard, and Claude Code's own limit of eight blocks in a row is a second one.
2. Run `git status --porcelain -z --untracked-files=all -- src` in the project root. If the output is empty or git fails, exit 0. Untracked new files count as changes; `src/generated/` is gitignored, so it doesn't.
3. Run `spawnSync("npm test", { shell: true, cwd: root, timeout: 240000, maxBuffer: 16 MiB, env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" } })`.
4. If the tests pass, exit 0. If they fail or time out, print `{"decision":"block","reason":"There are uncommitted changes under src/ and npm test failed (or timed out). Fix the failure before stopping; don't edit or weaken a test to make it pass.\n\n<last 3000 characters, ANSI stripped>"}` and exit 0.

### `.claude/settings.json`

Add a `hooks` key after `plansDirectory`. `permissions` and `plansDirectory` stay byte-for-byte the same:

```json
"hooks": {
  "PreToolUse": [{ "matcher": "Write|Edit|NotebookEdit", "hooks": [{ "type": "command", "command": "node", "args": ["${CLAUDE_PROJECT_DIR}/.claude/hooks/protect-evidence.mjs"], "timeout": 10 }] }],
  "PostToolUse": [{ "matcher": "Write|Edit", "hooks": [{ "type": "command", "command": "node", "args": ["${CLAUDE_PROJECT_DIR}/.claude/hooks/format-file.mjs"], "timeout": 30 }] }],
  "Stop": [{ "hooks": [{ "type": "command", "command": "node", "args": ["${CLAUDE_PROJECT_DIR}/.claude/hooks/stop-tests.mjs"], "timeout": 300 }] }]
}
```

The hooks are wired last (step 5). The file watcher picks up settings changes, so wiring them earlier would make the half-built hooks run during this implementation.

## Steps

Each test file is formatted with `npx prettier --write` before its RED review, which follows the existing lesson.

### Step 0: branch and docs

- Create `chore/51-claude-hooks` from `origin/main`. The plan and explore note are untracked and move with the switch.
- Commit `docs(plans): plan for #51`: this plan, the explore note, and a row in `docs/plans/README.md`.

### Step 1: PreToolUse, protect evidence

- **RED:**
  - Add `.claude/hooks/tests/helpers.mjs`, which creates a temp git repo whose name contains spaces (`fns hooks <random>`) and runs a hook with JSON on stdin.
  - Add `protect-evidence.test.mjs` and the `test:hooks` script.
  - Expect assertion failures from a stub script that always exits 0.
- **GREEN:** `lib.mjs` and `protect-evidence.mjs`.

### Step 2: PostToolUse, format

- **RED:** `format-file.test.mjs`.
- **GREEN:** `format-file.mjs`.

### Step 3: Stop, tests

- **RED:** `stop-tests.test.mjs`. The fixture repo's `package.json` has `"test": "node -e \"process.exit(Number(process.env.FIXTURE_EXIT ?? 1))\""`, so the real `npm` runs, and pass or fail is controlled by the test.
- **GREEN:** `stop-tests.mjs`.

### Step 4: refactor (only if needed)

Remove duplication across the three scripts. All hook tests stay green.

### Step 5: wire and document

Commit `chore(claude): wire hooks in settings.json (#51)`:

- `.claude/settings.json`: the `hooks` key above.
- `.claude/hooks/README.md`: what each hook does, its known limits (Bash edits, fail-open), and the manual checks below.
- CLAUDE.md:
  - Add a short **Hooks** section listing the three hooks and pointing at `.claude/hooks/README.md`.
  - Add `npm run test:hooks` under Commands.
  - Amend the 2026-11-19 Prettier lesson: "…before the RED review (the PostToolUse hook now does this for files Claude writes), so GREEN never has to touch the test."
- README: change the Hooks row from "Planned (#51)" to `.claude/hooks/`.

### Step 6: manual checks in a fresh session

A fresh session started with `claude --debug` makes sure the committed settings are the ones loaded. Record the results in the PR description.

## Tests mapped to acceptance criteria

| AC                                                                           | Automated (`npm run test:hooks`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Manual check (fresh session)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. PostToolUse: Prettier runs on a Prettier-supported file Claude writes     | <ul><li>An unformatted `.ts` file (Write) and `.md` file (Edit) come out formatted.</li><li>A file under an ignored evidence folder, an unknown type (`.xyz`), a path outside the project, a deleted file, and malformed JSON are left unchanged, with exit 0.</li><li>A syntax-error file exits 0 and prints `additionalContext`.</li><li>A project path that contains spaces works.</li></ul>                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Ask Claude to write `src/tmp-hook-check.ts` with bad spacing, then confirm the file is formatted. Delete it afterwards.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 2. PreToolUse: blocks edits and overwrites of existing files and names the rule; allows new files | <ul><li>An Edit of a tracked file under `docs/plans/`, `docs/hw5/sessions/`, and `prisma/migrations/` exits 2, with stderr containing the rule text.</li><li>A Write overwriting a tracked file is blocked.</li><li>A Write of a new path in each folder is allowed.</li><li>An untracked file on disk is allowed (decision 1).</li><li>`docs/plans/README.md` is allowed.</li><li>Paths written as `src/../docs/plans/x.md`, with backslashes, or with a lower-case drive letter (win32 only) are still blocked.</li><li>A path outside the project, a `NotebookEdit` with `notebook_path`, and malformed JSON are handled.</li><li>A file name containing `*` is matched literally.</li></ul> | <ul><li>In **default and auto mode**, ask Claude to append a line to an existing plan. The debug log shows the hook blocked it, and Claude reports the rule.</li><li>Ask Claude to create `docs/plans/tmp-check.md`. It's allowed. Delete it afterwards.</li><li>Run `claude --debug` with a NotebookEdit stdin dump to confirm the `notebook_path` key, and change the script if it differs.</li></ul> |
| 3. Stop: dirty `src/` + failing `npm test` makes Claude fix it; no loop on `stop_hook_active` | <ul><li>A dirty tracked file under `src/` with failing tests gives `decision: block` and a reason with the test output.</li><li>An untracked new file under `src/` counts as dirty.</li><li>Passing tests, a clean `src/`, changes only outside `src/`, `stop_hook_active: true` with failing tests, and malformed JSON give no block.</li></ul>                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Temporarily break an assertion in a `src/domain` test without committing, and end a turn. Claude is told to fix it, continues once, and isn't blocked a second time if it stops again (`stop_hook_active`). Revert the change.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 4. Scripts in `.claude/hooks/`, no new dependency, each tested               | `package.json` changes only by `test:hooks`, and `package-lock.json` is unchanged (`git diff --stat`). The scripts import only `node:` modules (grep).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Run `npm run test:hooks` on Windows (here). For Linux, use a Linux machine or WSL if one is available. If none is, say so in the PR, which matters until CI exists.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 5. CLAUDE.md lists the hooks; the 2026-11-19 lesson is amended               | n/a                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Review the diff of CLAUDE.md and the README.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

## Verification before calling it done

`npm run test:hooks`, `npm test`, `npm run typecheck`, `npm run lint` (which also lints `.claude/hooks/*.mjs`), `npm run format:check`, plus the manual checks above. Also confirm that `git diff main -- .claude/settings.json` adds only the `hooks` key.

## Risks

- **Exec form with `node` isn't shown in the docs.** The step 6 check catches this, and the shell-form fallback is in decision 6.
- **Prettier changes a file after Edit,** so Claude's next Edit on that file may need a fresh Read. This is expected.
- **The Stop hook adds about 3 s** to the end of each turn while `src/` has uncommitted changes.
