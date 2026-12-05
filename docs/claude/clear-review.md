## C.L.E.A.R. review (course definition)

Source: John Guerra, _Claude Code Extensibility_ (CS 6983, Fall 2026, Week 11), slide "The C.L.E.A.R. Framework", <https://johnguerra.co/lectures/aiCoding_fall2026/11_Claude_Code_Extensibility/>. The slide offers it as a structured way to review AI-generated code. The labels are the slide's own; the prompts are paraphrased.

- **Context** — Does the change fit the project's architecture and conventions?
- **Logic** — Is the business logic correct, and are edge cases handled?
- **Evidence** — Are there tests, and do they really check the behavior?
- **Architecture** — Does it follow the patterns already in use? Does it add dependencies?
- **Risk** — Are there security problems, performance concerns, or data exposure?

## How Fair-n-Square applies it (our own adaptation, not from the course)

What each letter means in this repo:

- **Context:** the conventions in CLAUDE.md and its imported modules, and the issue's acceptance criteria.
- **Logic:** the domain rules, with each acceptance criterion traced to code.
- **Evidence:** RED/GREEN commits for test-first work, tests that fail when the behavior breaks, and the checks that actually ran.
- **Architecture:** the `src/app` → `src/server` → `src/domain` direction, the server action order, and asking before adding a dependency.
- **Risk:** the Security section, the visibility rules (no results before `RELEASED`, no judge names shown to teams), and performance.

How a review runs:

1. **Writer and reviewer are independent.** Whoever wrote the change, person or agent, doesn't review it. The reviewer reads the diff and the checks, not the writer's summary.
2. **Every finding has evidence:** a `file:line`, a failing test, or command output, plus which letter it falls under. A finding without evidence is a question, not a blocker.
3. **The writer revises,** answers each finding as fixed, or explains why not, and the reviewer checks the fix.
4. **A human team member signs off before merge.** An AI agent (Claude, Codex) answering a checkpoint is not a sign-off. The independent reviewer records all five results, each with its evidence, in a GitHub PR review comment, and any human sign-off is recorded separately.

The `AI review` workflow (`.github/workflows/ai-review.yml`) also posts an automated C.L.E.A.R. review on every push to a PR from this repo (PRs from forks get none). It is input for the human reviewer: it doesn't replace the independent review (step 1) or the sign-off (step 4).
