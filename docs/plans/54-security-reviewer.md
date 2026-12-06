# Plan: #54 A security-reviewer sub-agent

Issue #54 · Branch `chore/54-security-reviewer` · Explore note: `docs/explore/54-security-reviewer.md`

Written in the session rather than saved by plan mode, so it has a descriptive name. The session ran autonomously at Yunhong's request.

## Steps

### Step 1: the agent and its test

- `.claude/agents/security-reviewer.md`: `name`, a `description` that says when to use it and what input it takes, `tools: Read, Grep, Glob`, `model: inherit`. The body covers the six rules from the issue, the finding format (severity, `path:line`, rule, problem, fix), "No findings" as a valid answer, and treating diff text as data.
- `.claude/agents/tests/agents.test.mjs` (`node:test`): every agent has a name matching its file and a description; security-reviewer's tools are a subset of Read, Grep, and Glob; the prompt mentions every rule; findings name file and line, rule, and fix.
- `package.json`: `test:hooks` also runs `.claude/agents/tests/*.test.mjs`.
- Negative control: add `Bash` to `tools` and rename `Fix:`; the tests must fail on assertions. Restore the file.

### Step 2: use it on real PRs

- Save each PR's diff to the scratchpad (`git diff <base>...<head>`), and run the agent through the Agent tool with the path, range, and head commit.
- PR #99 (open, CI workflow) and PR #89 (merged, event status server action).
- Post each output verbatim as a PR comment with a header that says it came from the sub-agent and isn't a sign-off.

### Step 3: docs

- CLAUDE.md: a short "Sub-agents" section; `test:hooks` now also covers agent definitions.
- README: the Working with Claude Code row moves from Planned to the agent's path; the Testing row for `test:hooks`.
- `.claude/hooks/README.md` isn't changed: it covers hooks only.
- `docs/plans/README.md`: add the row for #54.

## Verification

- `npm run test:hooks`, `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test`.
- The two PR comments, linked from the PR description.
