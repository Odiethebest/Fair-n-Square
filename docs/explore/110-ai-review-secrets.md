# Explore: #110, keep secrets out of the AI review's reach

2026-12-05 · Issue #110 · Branch `chore/110-ai-review-secrets` from `main` at 8902de9

## Why now

- #56 chose to document the risk and leave `ai-review.yml` as it was ([`56-ai-review.md`](56-ai-review.md), "Decision (Ziqi)").
- On PR #108 (#105), run 47594362502's `review` job ended with GitHub's "Skip output 'review' since it may contain secret", so `post` failed. That run took 8 turns and had 2 denied tool calls. No output was kept, so the cause is unknown. The old `CLAUDE_CODE_OAUTH_TOKEN` was deleted and revoked, and a new one was set at 2026-12-06 01:53 UTC.
- Ziqi decided to harden the workflow before anything else touches #108 ("先把风险解决了").

## What Claude could reach in the review job

On `main` at 8902de9, with the action pinned at v1.0.295, which installs Claude Code 2.1.337:

| What                                     | How                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Evidence                                                                                                                                                                                                            |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The job's GitHub token, in `.git/config` | Agent mode's `configureGitAuth` sets the `origin` URL to `https://x-access-token:<token>@github.com/…` unless `allowed_non_write_users` or `allowed_bots` is set. `.git/config` is inside the working directory, so Read opens it without a rule, and `grep -r` finds it.                                                                                                                                                                                                                  | `src/github/operations/git-config.ts` (the `else` branch); run 47594362502's log: "Updating remote URL with authentication..." and "✓ Updated remote URL with authentication token"                                 |
| The environment of Claude's process      | `grep` on `/proc/<pid>/environ` (`Bash(grep:*)`); `gh … --jq '$ENV.NAME'` (`Bash(gh pr view:*)` allows any flag)                                                                                                                                                                                                                                                                                                                                                                           | [`56-ai-review.md`](56-ai-review.md), "After the first runs"                                                                                                                                                        |
| Any file on the runner                   | `git diff --no-index` (`Bash(git diff:*)`)                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Same                                                                                                                                                                                                                |
| `main`'s project settings                | The action restores `.claude/`, `.mcp.json`, and `CLAUDE.md` from `main`, then starts Claude with `settingSources: ["user", "project", "local"]` unless `claude_args` passes `--setting-sources`. So `main`'s allow rules join the tool list (`Bash(npm run *)`, `Bash(npx vitest *)`, `Bash(git diff*)`, `Bash(git show *)`), and `npm run` runs scripts from the PR head with the secrets in the environment. `npm run test:hooks` needs no `npm ci`, because it is plain `node --test`. | `base-action/src/parse-sdk-options.ts` (`settingSources`); `src/github/operations/restore-config.ts`, whose comment warns that a restored hook or setting that calls `npm run` runs "whatever the PR head provides" |
| `main`'s hooks                           | The Stop hook runs `npm test` when `src/` has uncommitted changes. A clean checkout has none, but `git diff --output=src/<file>`, which `Bash(git diff:*)` allows, would create one.                                                                                                                                                                                                                                                                                                       | `.claude/hooks/stop-tests.mjs`                                                                                                                                                                                      |
| `main`'s MCP servers                     | The action writes `enableAllProjectMcpServers: true` to `~/.claude/settings.json`, so `.mcp.json`'s `playwright` server starts through `npx @playwright/mcp@0.0.86` with the job's environment                                                                                                                                                                                                                                                                                             | `base-action/src/setup-claude-code-settings.ts`; run 47594362502's log: "Updated settings with enableAllProjectMcpServers: true"                                                                                    |

The job's GitHub token can only read and expires with the job, and GitHub masks it, so a review that quoted it would be dropped, not posted. #108 is about secret scanning, so a review that searched the checkout for token-shaped strings would have found the one in `.git/config`. That would explain the dropped output without the OAuth token being involved. It can't be confirmed, because nothing from that run was kept.

## How Claude Code 2.1.337 applies the first version's rules

The first version (commit d2fc11e) still gave Claude a few commands. Local probes ran it with the same version the action installs: `claude -p --setting-sources project --permission-mode default`, in an empty scratch folder. The allow list was that version's, plus `Bash(npm run *)` and `Bash(git diff*)`, standing in for `main`'s settings. Every call used harmless arguments. None printed a secret.

| Call                                                                                                                        | Result                                            |
| --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| `gh pr view 1 -R … --json number`                                                                                           | Ran                                               |
| The same with `--jq .number`, `-q .number`, `--template '…'`, or `-t '…'`                                                   | Denied                                            |
| The same with `--"jq"`, `-"q"`, or `'--jq'`                                                                                 | Denied: quoting doesn't get around a rule         |
| `git diff HEAD^1 HEAD --stat`                                                                                               | Ran                                               |
| `git diff HEAD^1 HEAD --no-index a b`, `git diff HEAD^1 HEAD --output=out.txt`                                              | Denied, though `Bash(git diff*)` allowed them     |
| `npm run`                                                                                                                   | Denied, though `Bash(npm run *)` allowed it       |
| Read a missing file under a `Read(//<absolute path>/denied/**)` rule, and one beside that folder, inside the working folder | "denied", and "File does not exist"               |
| Read `.git/config`, its absolute path, and `.git/../.git/HEAD`, with `Read(./.git/**)`                                      | All denied                                        |
| Read a symlink to `.git/config`, and a symlink to `/etc/hosts` with `Read(//etc/**)`                                        | Both denied: rules apply to where the link points |

## What the security review of the first version found

The `security-reviewer` sub-agent reviewed d2fc11e…b7f507e. Its three findings were checked with probes in a scratch repo whose `.git/config` held a harmless marker. These probes used the first version's exact `claude_args`:

| Call                                                                            | Result                                                                                                      |
| ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `gh pr view 1 -R … --json number -cq .number`                                   | **Ran** and printed the jq result: `-c` (`--comments`) and `-q` combine, and no deny string matches `-cq`   |
| `cat .git/config`, `head -1 .git/config`, `wc -c .git/config`, `grep -r … .git` | Denied: the path is checked against `Read(./.git/**)`                                                       |
| `ls -la`, `find . -name config`, `grep -r … .`, `git ls-files -o`               | **Ran** with no allow rule: Claude Code allows read-only commands inside the working folder                 |
| `rg <marker> --hidden .`                                                        | **Ran and printed the marker line from `.git/config`**: a search from `.` isn't caught by a rule on `.git/` |
| `cat /etc/hosts`; Read `/etc/hosts`                                             | Blocked: outside the working folder                                                                         |

So a deny list can't keep up. Combined short flags and recursive searches get around it, and Claude Code adds read-only commands of its own. On the runner, `rg --hidden x-access-token .` would have printed the job's token.

The session also offers tools that run commands or reach the network, such as `Monitor`, `Task`, `RemoteTrigger`, `PushNotification`, and `ShareOnboardingGuide`. That is the tool list in the init message of a headless 2.1.337 session.

The second finding was about the logs. Every `run` step's log shows its `env:` values, so a review that `post` refused was still printed in `post`'s log.

## The final design, and how it was checked

- **`--tools Read`** limits the built-in tools to Read. Claude Code adds `StructuredOutput` for `--json-schema`. The action passes `--tools` straight to the CLI (`parse-sdk-options.ts` handles only the model, turns, directories, tool lists, MCP config, and setting sources).
- **A step before Claude** writes `.ai-review/`: `pr.json` from `gh pr view`, an `issue-<n>.json` for each issue the PR closes or names (at most 10), `diff-stat.txt`, one `diff/<path>.patch` per changed file, and `files.txt` from `git ls-files`. A dry run against PR #108 wrote `pr.json` (its `closingIssuesReferences` is `[105]`), six issue files, the patches, and the file list. `gh issue view` given a PR's number returns the PR's text, so a `#number` that names a PR gets a file too.
- **The token check runs inside `review`**, after Claude. It reads the review from the action's execution file (`$RUNNER_TEMP/claude-execution-output.json`, the raw SDK messages, whose `result` message carries `structured_output`). It writes `review=` to `$GITHUB_OUTPUT` only when the review passes, so a refused review never reaches an `env:` value or a log.

A probe ran with the final `claude_args` and `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1`:

| Check                                                                     | Result                                                    |
| ------------------------------------------------------------------------- | --------------------------------------------------------- |
| Tools in the session                                                      | `Read, StructuredOutput`                                  |
| Read a file in the working folder, and `.ai-review/pr.json`               | Worked                                                    |
| Read `.git/config`, `~/.claude.json`                                      | Denied                                                    |
| Read `/etc/hosts`, and a file in the folder above                         | Denied: not granted, so `Read(./**)` doesn't widen access |
| Run `ls` with any tool                                                    | Impossible: no shell tool                                 |
| Structured output                                                         | Returned, `subtype=success`                               |
| Deny entries for tools that `--tools` already removed (`Bash`, `Task`, …) | Accepted; the session starts                              |

## Other facts

- The action installs the native build ("Installing Claude Code native build 2.1.337…" in the run log). Native builds have no Grep or Glob tools (CLAUDE.md, Lessons learned, 2026-11-19), so with only Read, Claude opens files by path, finds them in `.ai-review/files.txt`, and can't search file contents.
- `git grep` was considered as a search tool and left out. Its `-O` / `--open-files-in-pager` option runs a command, and git accepts abbreviated long options.
- `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB`: the action's `docs/security.md` says Claude then "does a best-effort scrub of Anthropic, cloud, and GitHub Actions secrets from subprocess environments. On Linux runners with bubblewrap available, subprocesses additionally run with PID-namespace isolation." The action passes the job's `env.CLAUDE_CODE_SUBPROCESS_ENV_SCRUB` through (`action.yml:318`). With no shell it has nothing to scrub; it stays as a second layer.
- With `--setting-sources user`, the only user settings are what the action writes (`enableAllProjectMcpServers: true`). With no project source, nothing reads `.mcp.json`, and CLAUDE.md isn't loaded automatically, so the prompt has to tell Claude to read it.

## Decisions

1. **`--setting-sources user`:** `main`'s allow rules, hooks, and MCP servers don't load in the review.
2. **Only Read:** `--tools Read`, with `--allowedTools "Read(./**)"`. Claude can't run any command, so nothing can print the environment, search the checkout, or run code from the PR.
3. **Denied** (a deny wins over any allow, whatever its source):
   - Repeating `--tools`, in case it is ever dropped: `Bash`, `Monitor`, `Task`, the editing tools, the web tools, and skills.
   - Read of `.git/`, `/proc`, `/home/runner/work/_temp`, `~/.claude`, `~/.claude.json`, and `~/.config`.
4. **A collect step** writes the PR, its issues, the diff, and the file list into `.ai-review/` before Claude starts, using the job's read-only token. Claude never runs `gh`, so it never needs a token.
   - The issues come in order: the ones the PR closes first, then `#numbers` from its title and body, without repeats, at most 10.
   - It fails if the PR tracks files in `.ai-review/`.
   - It runs before the action writes the token into `.git/config` (the checkout uses `persist-credentials: false`), so nothing it copies can hold that token.
5. **`CLAUDE_CODE_SUBPROCESS_ENV_SCRUB: "1"`** on the `review` job, without bubblewrap. With no shell there is nothing to isolate. Installing bubblewrap would mean an apt step plus relaxing an AppArmor sysctl.
6. **A check step in `review`:**
   - It first proves Claude's tool set on the runner. It fails unless the session's init message lists exactly `Read` and `StructuredOutput` and no MCP servers. The action's log hides that message, and `--tools` covers only built-in tools, so this is what catches an MCP server or a tool added by a later action version. In agent mode, v1.0.295 adds an MCP server only when `allowedTools` names its tools, or for commit signing (`src/mcp/install-mcp-server.ts`).
   - It reads the review from the execution file and refuses an Anthropic or GitHub token shape, using `grep -qE`.
   - Only a review that passes becomes the job output, so a refused one appears in no log and never reaches `post`.
   - The prompt tells Claude never to copy a token, key, or password into the review, even a fake one from the diff.
7. **Prompt:** read `.ai-review/` and CLAUDE.md with its imports. A denied read means a rule is working, so don't look for another way.
8. **Test:** `.github/tests/ai-review.test.mjs`, run by `npm run test:hooks`. It runs the collect, check, and post scripts for real.

Considered and left out: `allowed_non_write_users`. It would switch the action to a credential helper, so `.git/config` holds no token, and it would turn on the scrub and install bubblewrap. But it also turns off the action's check that the actor has write access, and the action's docs say to use it "with extreme caution".

## Second pass of the security review

The `security-reviewer` checked 97ada3d. It found both fixes landed and that no secret is reachable. It also raised:

- **A question:** `--tools` doesn't cover MCP tools that the action might add. Answered by the tool check in decision 6.
- **A bug:** `unique` sorted the issue numbers, so `.[:10]` kept the 10 smallest, and a PR naming `#1`–`#10` lost its closing issue. Fixed by the order in decision 4.
- **An optional guard:** fail when the PR tracks `.ai-review/`. Added.

Each of these has a test, and putting back `unique` or disabling the tool check makes its test fail.

The result message that the action logs with `show_full_output: "false"` is a summary (`run-claude-sdk.ts`, `sanitizeSdkOutput`: subtype, turns, cost, denial count). It doesn't include `structured_output`, so a refused review doesn't reach the Claude step's log either.

## What this doesn't fix

- Write access is still the boundary. A `pull_request` run uses the PR's own workflow file, so a PR can change these rules for its own review. That is also how the #110 PR tests its own rules.
- The job's GitHub token stays in `.git/config` and in the environment, because the action writes it there. `Read(./.git/**)` and having no shell close Claude's ways to it. It can only read, and it expires with the job.
- GitHub masks only the exact value of a secret, and the check only looks for token shapes, so an encoded token would pass both. What keeps the values away from Claude is having only Read.
- The review can no longer search the code, so it may miss context outside the diff.

## What the acceptance criteria need

| AC                                                                                                          | Change                                                                                        | How to check it                                                                               |
| ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| No `Bash(grep:*)`, `Bash(ls:*)`, or `Bash(git diff:*)`; diffs from `git diff HEAD^1 HEAD`                   | No Bash at all: `--tools Read`; the collect step writes the diffs with `git diff HEAD^1 HEAD` | The test checks `--tools Read`, the exact allow list, and the collect script's output         |
| Deny rules for `npm`, `npx`, `node`, `git diff --no-index`, and reads of `/proc`, temp, and Claude's config | `Bash` itself is denied, which covers every command; the Read deny rules                      | The test; the probes above                                                                    |
| `post` refuses token-shaped strings without printing the match                                              | The check moved into `review`, so a refused review never reaches `post` or a log              | The test runs the check on random fake tokens (never printed) and an ordinary review          |
| A `test:hooks` test                                                                                         | `.github/tests/ai-review.test.mjs`, added to the `test:hooks` glob                            | It fails against `main`'s workflow and passes after the change                                |
| The PR's own AI review runs with the new settings and posts                                                 | The PR runs its own workflow file                                                             | The run log shows `"settingSources": ["user"]` and the new tool lists, and a review is posted |
| `security.md` updated                                                                                       | The AI review bullet under "Security gates"                                                   | Read it                                                                                       |

The issue names the built-in Read, Grep, and Glob. The native build has no Grep or Glob, so Claude gets Read, plus `.ai-review/files.txt` to find files. The security review showed why command-level deny rules weren't enough, which is why the final version goes further than the criteria: no commands at all.
