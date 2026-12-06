# Explore: #56 AI review of every PR with claude-code-action

2026-12-04 · Explore phase (read-only) · Issue #56 · Branch `chore/56-ai-review` from `main` at 66195f0

## Summary

The repo has one workflow, `deploy.yml`. Nothing reviews PRs automatically, and the `CLAUDE_CODE_OAUTH_TOKEN` secret doesn't exist yet. `anthropics/claude-code-action` runs in "agent mode" whenever the workflow gives it a `prompt`. In that mode it creates no tracking comment and writes nothing to GitHub on its own. If the workflow passes its own `GITHUB_TOKEN` as `github_token`, the action uses that token as is. It skips the Claude GitHub App and its OIDC exchange, so the job's `permissions:` block sets everything the token can do. The action can also return Claude's answer as a structured output. That allows two jobs: one where Claude reviews with a read-only token, and a second, with no Claude in it, that posts the review. Claude then never holds a token that can write.

## What ran

| Check                                                                                                                                                              | Result                                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| `gh secret list`                                                                                                                                                   | `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `VERCEL_TOKEN`. No `CLAUDE_CODE_OAUTH_TOKEN`                                                 |
| `gh repo view`                                                                                                                                                     | Public, default branch `main`                                                                                                      |
| `gh api repos/anthropics/claude-code-action/releases`                                                                                                              | Latest is `v1.0.295` (2026-12-04). The moving `v1` tag follows it. `v1.0.295` is commit `55f40d5a5f8e26ab89392273c9ba4aa91db07a19` |
| Read at `v1.0.295`: `action.yml`, `docs/usage.md`, `security.md`, `faq.md`, `solutions.md`, `setup.md`, `configuration.md`, `examples/pr-review-comprehensive.yml` | Findings below                                                                                                                     |
| Read at `v1.0.295`: `src/github/token.ts`, `src/modes/agent/index.ts`, `src/entrypoints/run.ts`                                                                    | How the action picks a GitHub token, and what agent mode does before Claude starts                                                 |
| `which actionlint yamllint`                                                                                                                                        | Neither is installed. The workflow's syntax gets checked by GitHub when the branch is pushed                                       |

## What exists

- `.github/workflows/deploy.yml` (#55) sets the repo's workflow style: a header comment that names the issue and the explore note, `permissions: contents: read` at the top, `actions/checkout@v7` with `persist-credentials: false`, a guard so fork PRs (which get no secrets) skip the job, `concurrency` per PR, `timeout-minutes` on every job, and secrets passed only through `env:` or `with:`.
- `ci.yml` (#53, Yunhong's) isn't on `main` yet. This workflow doesn't depend on it.
- `docs/claude/clear-review.md` (#50) defines C.L.E.A.R. as Context, Logic, Evidence, Architecture, Risk, credited to the course deck, and adds our own rules: writer and reviewer are independent, every finding cites evidence (a finding without evidence is a question, not a blocker), and only a human team member signs off ("An AI agent ... answering a checkpoint is not a sign-off").
- `docs/claude/security.md` is the Security section that CLAUDE.md imports: `requireEventRole` everywhere except `createEvent` and `listMyEvents`, Zod on every input, no `$queryRawUnsafe`, no `dangerouslySetInnerHTML` for team descriptions or comments, no secrets in code or logs, results hidden until `RELEASED`, no judge names shown to teams, no fetching of user-supplied URLs.
- `README.md` lists "AI review of every PR with `claude-code-action`" as Planned in the CI/CD table (line 278), and the settings table lists the GitHub secrets by name.
- `.claude/settings.json` runs three hooks (#51). `.claude/skills/` holds `fix-issue` (Ziqi's HW5) and `clear-review` (Yunhong's HW5, with `disable-model-invocation: true`). CLAUDE.md says neither person reuses the other's skill. `.mcp.json` has `playwright` and `github-yunhong`.
- Ownership (#37): `ai-review.yml` and `docs/claude/` are Ziqi's. `README.md` is Ziqi's. `.claude/` and `ci.yml` are Yunhong's, and this issue doesn't touch them.

## What the action's docs and source say (v1.0.295)

- **Modes.** With a `prompt` input the action runs in agent mode (`src/modes/agent/index.ts`). It checks that the actor is a human with write access, sets up git auth for the checkout, writes the prompt to a file, and starts Claude Code. There's no tracking comment (`commentId: undefined`), so the action itself posts nothing.
- **GitHub token.** `setupGitHubToken()` (`src/github/token.ts:158`) returns the `github_token` input whenever one is given and logs "Using provided GITHUB_TOKEN for authentication". Only without it does the action request an OIDC token (`id-token: write`) and exchange it for a Claude GitHub App token. That exchange checks that the workflow file matches the default branch, so the PR that adds the workflow couldn't review itself, and the App's token can write contents, PRs, and issues. `run.ts:279` puts the chosen token in `GH_TOKEN` for Claude's `gh` commands. The FAQ adds that with a `github_token`, comments come from that token's user (here `github-actions[bot]`), and `use_sticky_comment` doesn't work.
- **Authentication to Claude.** `claude_code_oauth_token: ${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}`. Pro and Max users generate the token with `claude setup-token`.
- **Permission mode.** The default is auto mode, where a safety review can allow tool calls that no rule covers. The docs say to use `--permission-mode default` when `--allowedTools` must be a strict list: in a workflow, nothing can approve a prompt, so whatever no rule covers is denied.
- **Base-branch config.** On PRs the action restores `.claude/`, `.mcp.json`, `CLAUDE.md`, and a few other paths from the base branch before Claude starts. Files that CLAUDE.md imports (`docs/claude/*.md`) aren't on that list, so they come from the PR head.
- **Forks.** PRs from forks are skipped by default (`allow_fork_prs: false`), and the step succeeds without output.
- **Structured output.** `--json-schema '<schema>'` in `claude_args` makes the action validate Claude's answer and return it as the `structured_output` output. The docs say to pass it to scripts only through `env:`.
- **Logs.** `show_full_output` is off by default and turns on automatically when `ACTIONS_STEP_DEBUG` is set. `display_report` is off by default.

## Decisions (proposed in the plan)

1. **Two jobs.** `review` runs the action with a token that can only read (`contents`, `pull-requests`, and `issues` read). Claude returns the review as structured output. `post` has `pull-requests: write` and nothing else, runs no Claude and no repo code, and posts the text as one PR review of type COMMENT (`gh pr review --comment`). So the only write in the workflow is the PR review, and Claude can't post anything itself. GitHub also refuses to pass a job output that contains a secret, which gives a second guard against the token reaching the comment.
2. **The workflow's `GITHUB_TOKEN`, not the Claude GitHub App.** No App to install, the token can't do more than `permissions:` allows, and the PR that adds the workflow reviews itself. The review shows up as `github-actions[bot]`.
3. **A strict tool list.** `--permission-mode default`. Allowed: `gh pr view`, `gh pr diff`, `gh issue view`, `grep`, and `ls`, plus the built-in read tools. Denied: editing tools, web tools, and skills. Claude runs no repo code, no tests, and no `npm`. CI runs those (#53).
4. **Pin the action to `v1.0.295`'s commit SHA.** It's a third-party action that receives a secret. The pinned version changes only in a reviewed PR.
5. **A new review for every push.** One concurrency group per PR cancels a review that's still running when a newer push arrives. The `post` job adds a fixed header (reviewed commit, "advice, not a sign-off") so that text never depends on Claude.
6. **Advice, not a gate.** Findings never fail the job. The job fails only if no review got posted. It shouldn't become a required check when branch protection is set up.

## What the acceptance criteria need

| AC                                                                                       | Change                                                                                                                                                                                                                                  | How to check it                                                                                           |
| ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Runs claude-code-action when a PR is opened or updated, and posts one review comment     | `.github/workflows/ai-review.yml` on `pull_request` (`opened`, `synchronize`, `reopened`, `ready_for_review`). The `post` job posts exactly one PR review per run                                                                       | The #56 PR itself: a COMMENT review from `github-actions[bot]`, and one more after the next push          |
| Follows `docs/claude/clear-review.md` and the Security section, and says what it checked | The prompt points at both files and sets the review's shape: the five headings in order, `file:line` evidence for each finding, a Risk pass over the Security rules, and a "What I checked" section that also lists what wasn't checked | Read the review on the #56 PR                                                                             |
| The only write permission is for PR comments; the token is never printed                 | `permissions: {}` at the top; `review` gets reads only; `post` gets `pull-requests: write` only. The secret goes only to the action's input. `show_full_output` stays off. No `set -x`, no `echo` of secrets                            | The "GITHUB_TOKEN Permissions" block in each job's "Set up job" log; read the logs of the first run       |
| The job passes once the review is posted; findings don't block a merge                   | Nothing reads the findings to decide pass or fail. `post` fails only when the review is empty or `gh` fails                                                                                                                             | The first run is green whatever the review says. Branch protection (#37, after #53) leaves this check out |

## Human setup (Ziqi), before the workflow can run

1. Run `claude setup-token` locally (needs a Pro or Max plan) and copy the token.
2. Add it as a repository secret with `gh secret set CLAUDE_CODE_OAUTH_TOKEN`, which asks for the value, so it never lands in shell history. Claude never sees or handles this value.
3. Leave "Allow GitHub Actions to create and approve pull requests" off (Settings → Actions → General). The `post` job only needs to comment, and with that setting off, its token can never approve a PR.

## Risks and open points

- **Quota.** Every push to a PR starts a review on Ziqi's Claude subscription, including "merge main into the branch" pushes. The concurrency group drops reviews that a newer push replaces, and a 20-minute timeout bounds a run that hangs.
- **`pull-requests: write` is broader than "comments".** GitHub has no narrower scope. The same scope can also edit a PR's title or body. Only the `post` job has it, that job runs only `gh pr review`, and it doesn't check out the repo.
- **What Claude can read.** In `default` mode the read tools work inside the checkout. The token values sit in the environment of Claude's process. ~~No allowed command prints the environment~~ (wrong: see "After the first runs" below), and GitHub drops a job output that contains a secret, so a leaked value would make the `post` job fail rather than post it.
- **Prompt injection.** PR text, ~~issue text,~~ and code comments are written by the two collaborators (anyone can open an issue on a public repo: see "After the first runs" below). Only people with write access can start a run, and fork PRs are skipped. The prompt still tells Claude to treat all of it as data.
- **The PR can change its own review.** For a `pull_request` event, the workflow file and the `docs/claude/` rules come from the PR, so a PR could weaken its own review. `CLAUDE.md` and `.claude/` come from `main`. With two collaborators and a human reviewer on every PR, this is acceptable.
- **Hooks in CI.** `.claude/settings.json` from `main` loads in the action's session. Claude can't edit files, so the format and evidence hooks never fire, and the Stop hook finds no changes under `src/` and does nothing.
- **Untested assumptions.** The docs don't say whether agent mode works with a token that has no write permission at all, and they don't say whether a `GITHUB_TOKEN` can post a COMMENT review while approvals by Actions are off. The first run tests both. If either fails, the fallbacks are `pull-requests: write` on `review`, or `gh pr comment` in place of `gh pr review --comment`.
- **Stale worktrees** from earlier sessions are still registered: `/private/tmp/fair-n-square-issue-39` and `/private/tmp/fair-n-square-issue-50`. Both of their PRs have merged. They're outside this issue, so they were left alone.

## After the first runs (2026-12-04, PR #87)

- **Run 47471893283 (89e1327):** both jobs passed, and one COMMENT review came from `github-actions`. The review said it had read only the first part of the diff: `gh pr diff` output of about 30K characters was cut off. Commit 110f873 changed three things. The checkout fetches depth 2. `Bash(git diff:*)` is allowed. The prompt says to read each file's diff with `git diff HEAD^1 HEAD -- <path>`, and to put every word that starts with `@` in backticks (the review's own nit).
- **Run 47473195064 (110f873):** both jobs passed, and a second review was posted, one per run. That review found that the risk bullet "No allowed command prints the environment" is wrong:
  - `grep . /proc/self/environ` prints the environment of Claude's process, including `CLAUDE_CODE_OAUTH_TOKEN`.
  - `git diff --no-index` can read any file.
  - Checked locally: `gh --jq '$ENV.NAME'` prints an environment variable, so `gh pr view` can too.

  A prompt injection could get Claude to put the token, encoded, into the public review. GitHub masks only the exact value.

- **Superseded by #110 (2026-12-05):** after run 47594362502 on PR #108 dropped its review as possibly containing a secret, the workflow was hardened. See [`110-ai-review-secrets.md`](110-ai-review-secrets.md).
- **Decision (Ziqi): document the risk; leave the workflow as it is.** Only people with write access can start a run. They can already read every secret by editing the workflow in their own PR (a `pull_request` run uses the PR's workflow file), so write access is the real boundary. The risk that remains is text written by someone outside the team, such as an issue that a PR links: the repo is public, so anyone can open an issue. The README's AI review section says so. Hardening is still possible later:
  - `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1` (subprocess env scrub, plus bubblewrap PID isolation);
  - a deny rule for `Read(//proc/**)`;
  - removing `grep` and `ls`;
  - allowing only `git diff HEAD^1 HEAD -- ` as a prefix.
