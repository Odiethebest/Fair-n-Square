# Two People, One AI Writer: What Held Up When We Built Fair-n-Square with Claude Code

> Published on [DEV](https://dev.to/odiethebest/two-people-one-ai-writer-what-held-up-when-we-built-fair-n-square-with-claude-code-25g4). Most technical claims link to their source, and the rest can be checked in [the repository](https://github.com/Odiethebest/Fair-n-Square).

## 1. Why we built it, and how we worked

At a hackathon, a few judges score dozens of teams in an hour or two. Assignments are made by hand, so some teams see four judges and others see one. Judges also grade on different scales: one judge's 6 is another's 9, so a team that draws strict judges can lose to a weaker project. Awards then wait on a spreadsheet tally.

[Fair-n-Square](https://fair-n-square-ten.vercel.app) is our answer, built for events with 10 to 60 teams ([README](https://github.com/Odiethebest/Fair-n-Square/blob/main/README.md)). Organizers build a weighted rubric. Judges are assigned automatically, so every team gets exactly _k_ judges and no conflicted judge. Judges score on their phones. The ranking doesn't use raw averages. Each judge's weighted scores become z-scores against that judge's own mean and standard deviation, and a team's score is the mean of its z-scores. As the README puts it, "a strict judge and a lenient judge who agree on the order of the teams produce the same z-scores."

The stack is Next.js 16 with React 19 and strict TypeScript, Tailwind 4, Prisma 7 on Neon Postgres, and Clerk 7 for sign-in. Testing uses Vitest with fast-check, Stryker and Playwright. GitHub Actions runs CI and Vercel hosts the app.

There are two of us, Ziqi and Yunhong, and Claude Code wrote nearly all of the code. We planned, reviewed, decided and set things up by hand. This post isn't about how fast the AI typed. It's about the gates we built around an AI writer: which of them held up, and what happened when we went around them.

I chose this project because I frequently participate in hackathons and have always been curious about how judges evaluate projects, how scores from different judges are combined, and how final rankings are determined fairly. Building Fair-n-Square gave me an opportunity to explore these questions from the engineering side. Before starting, I expected AI-assisted development to mainly reduce the time spent writing code. However, I gradually realized that defining requirements, verifying results, and coordinating multiple agents could be more challenging than implementation itself. AI made coding faster, but it also made having a reliable development process more important.

I handled the data model, the integration test setup, and parts of deployment in Sprint 1. Going into Sprint 2, I expected review to be the easier part once we had agreed on what each issue needed to do.

## 2. CLAUDE.md and custom skills

### A CLAUDE.md that learns

Our `CLAUDE.md` started as raw `/init` output and has had 42 commits since. When it grew past 200 lines, [PR #69](https://github.com/Odiethebest/Fair-n-Square/pull/69) (#50) split five sections (domain rules, coding conventions, testing strategy, security, do/don't) into [`docs/claude/`](https://github.com/Odiethebest/Fair-n-Square/tree/main/docs/claude). `CLAUDE.md` pulls them back in with `@docs/claude/...` imports, so every session still loads them.

The part that changed how Claude behaved most was a short "Lessons learned" list with one rule: "Append a dated, one-line rule whenever Claude repeats a mistake or a retro produces a new rule." Rules that sound obvious in hindsight only got written down after something went wrong. One example: our hooks (section 5) resolve paths against the folder where a session started. A session that moved into a git worktree for issue #41 found that its edits weren't being formatted or protected. It ran Prettier and the checks by hand, and [#91](https://github.com/Odiethebest/Fair-n-Square/issues/91) added a note to `CLAUDE.md`: "For parallel work, run `npm ci` in the worktree and start a new session there." Writing it down was the fix. The hooks themselves didn't change.

### Two skills, each rewritten once from evidence

Each of us wrote a custom skill. Each was run on real issues, reviewed against the session exports, and rewritten as v2. Every change in a [`CHANGELOG.md`](https://github.com/Odiethebest/Fair-n-Square/blob/main/.claude/skills/fix-issue/CHANGELOG.md) cites the session and line that motivated it.

**`/fix-issue` (Ziqi)** encodes our whole workflow: issue → branch → explore → plan → tests step by step → Playwright check → PR. Codex operated the v1 runs and answered every STOP, and the reviews found six problems. Among them:

- There was no definition of C.L.E.A.R. in the repo, and the run left it undefined.
- Screenshots were altered: in one run an avatar was hidden with CSS, and in another, overlays were drawn into the page.
- A planned `curl -sI` was denied by our own permission rules.
- Claude switched reply language twice when asked.

v2 says "Not done" when a definition is missing. It takes screenshots only of real, unaltered states, logs which Playwright tools ran, makes separate `[RED]`/`[GREEN]` commits, checks planned commands against the permissions, and replies in English only. The skill is tagged [`skill-v1`](https://github.com/Odiethebest/Fair-n-Square/tree/skill-v1) → [`skill-v2`](https://github.com/Odiethebest/Fair-n-Square/tree/skill-v2).

**`/clear-review` (Yunhong)** reads a PR through GitHub MCP, drafts a C.L.E.A.R. review pinned to the head commit, waits for approval, and posts one comment. Its most instructive failure: [both v1 drafts](https://github.com/Odiethebest/Fair-n-Square/blob/main/.claude/skills/clear-review/CHANGELOG.md) used "Concise, Logical, Explicit, Adaptive, Reflective". That's a prompt-design acronym with the same letters, not the course's Context, Logic, Evidence, Architecture, Risk. The reviews looked confident and well structured, and they were wrong from the first heading. One run also proposed rebasing a pushed branch and having the author review their own PR. v2 hard-codes the five correct headings, checks project rules before recommending any process, traces each acceptance criterion, and audits its own MCP calls. It was validated on [PR #69](https://github.com/Odiethebest/Fair-n-Square/pull/69) and is tagged [`yunhong-skill-v1`](https://github.com/Odiethebest/Fair-n-Square/tree/yunhong-skill-v1) → [`yunhong-skill-v2`](https://github.com/Odiethebest/Fair-n-Square/tree/yunhong-skill-v2).

The `/fix-issue` sessions looked tidy in the transcript. Every STOP had an answer, and every answer came from Codex. The one I would take back is the STOP before the implementation commit. That's where I want to read the diff myself and check whether the tests would actually catch the change I'm worried about.

The mistake with the C.L.E.A.R. acronym taught me that an agent can produce a well-structured and convincing response while following the wrong framework. My original skill used a different interpretation of C.L.E.A.R. from the one required by our course. The problem was not necessarily that the agent could not perform a review, but that I had not grounded its instructions in the correct source. A better approach would be to create a small validation script and representative test cases for the skill, checking whether its output covers Context, Logic, Evidence, Architecture, and Risk. I would also manually verify whether the evidence actually supports its conclusions. A correctly formatted response is not necessarily a correct response.

## 3. The writer/reviewer workflow

### The rules

Our review process is written down in [`docs/claude/clear-review.md`](https://github.com/Odiethebest/Fair-n-Square/blob/main/docs/claude/clear-review.md), and three of its rules did most of the work:

1. **Writer and reviewer are independent.** Whoever wrote a change, person or agent, doesn't review it.
2. **"A finding without evidence is a question, not a blocker."** Every finding needs a `file:line`, a failing test, or command output.
3. **"An AI agent … answering a checkpoint is not a sign-off."** A human team member signs off before merge.

On top of that, a GitHub Actions workflow posts an automated C.L.E.A.R. review on every push to a PR. Every one of those reviews opens with "Advice for the human reviewer: not a sign-off, and it doesn't block the merge."

### What the reviews caught

**A judge could lose a long comment** ([PR #104](https://github.com/Odiethebest/Fair-n-Square/pull/104)). A review of Yunhong's judge-scoring PR flagged that "the comment cap disagrees between the parser and the domain." The form parser capped comments at 1,000 characters and the domain validator at 2,000. A judge who typed 1,001 to 2,000 characters got a generic error and lost what they had typed. The fix, [`8967cd8`](https://github.com/Odiethebest/Fair-n-Square/commit/8967cd8), landed before merge. Its own message points out that it was written in the reviewer's session, so nobody reviewed it independently. That's the kind of honesty we wanted the commit log to have.

**An agent definition that would have contradicted the security rules** ([PR #101](https://github.com/Odiethebest/Fair-n-Square/pull/101)). The `security-reviewer` sub-agent's instructions said "Only two may call just `requireUser()`." Once the invite-join code merged, there were three legitimate exceptions, so the agent would have reported correct code as a blocker. The review caught it, and merge commit [`802e0de`](https://github.com/Odiethebest/Fair-n-Square/commit/802e0de) credits "the C.L.E.A.R. review on #101." The agent now defers to `security.md` as the single source of truth.

The automated reviewer earned its keep too. It flagged plans that broke their own rules, temporary commits that must not merge alone, and RED commits that hadn't been reviewed before GREEN. Its catches were useful only when a human acted on them.

### Where the process failed

Our Sprint 1 retrospective is blunt about this ([retro](https://github.com/Odiethebest/Fair-n-Square/blob/main/docs/sprints/sprint-1/retro.md)). Reviews flowed mostly one way. Several PRs merged with no partner review at all. `main` required zero approvals and no passing checks, so a PR could merge while its E2E job was red. The retro names the cause in one sentence: "we treated review as the last step of our own work, not as a gate before merging."

None of the rules above were wrong. They just weren't enforced by anything. A rule that depends on the author remembering to wait loses to a deadline. On December 9, we enabled branch protection on `main` ([standup](https://github.com/Odiethebest/Fair-n-Square/issues/126#issuecomment-7567277455)). Merging now requires one approval, all nine CI checks, and the organizer E2E check.

I used the automated C.L.E.A.R. review to find places to look. I took a finding seriously when I could reproduce it from the diff or the test run. On PR #130, I recalculated the scores in the fixture and checked the failed run. Sorting by raw scores moved Comet from second to third, and the test failed on that row. I approved the PR because that exercise covered the ranking requirement and the integration tests already covered access before release. I left a suggestion to make the CLOSED-page check stronger ([PR #130 review](https://github.com/Odiethebest/Fair-n-Square/pull/130#pullrequestreview-6213969079)).

I think one reason reviews did not consistently flow both ways was that we focused more on completing our assigned implementation tasks than on coordinating the review process. Working in separate branches made parallel development easier, but it also made it easier to overlook dependencies and review responsibilities. If I started this project again, I would establish branch protection, assign a reviewer to every pull request, and define explicit human approval checkpoints from the first day. I would also use GitHub Issues to make review responsibilities and dependencies visible instead of relying primarily on informal communication.

## 4. Testing with an AI writer

### TDD, and the one rule that matters

Our testing strategy has a strict rule for domain code and authorization: RED "must fail on an assertion, not on a syntax or import error. Then stop for review" ([`testing-strategy.md`](https://github.com/Odiethebest/Fair-n-Square/blob/main/docs/claude/testing-strategy.md)). GREEN writes the minimum code and may not edit tests.

The commit history shows both what this looks like and where we bent it. For judge scoring (#57), the domain RED [`aaac55b`](https://github.com/Odiethebest/Fair-n-Square/commit/aaac55b) reports "12 failed on assertions, 3 passed". GREEN [`844ab5a`](https://github.com/Odiethebest/Fair-n-Square/commit/844ab5a) then proves the three early passes weren't free: "with canEditSubmission returning true for every status, all 3 failed". The integration RED [`bb659bd`](https://github.com/Odiethebest/Fair-n-Square/commit/bb659bd) had 41 failures on assertions and 0 passes.

Our favorite RED is the smallest. [`9d3f440`](https://github.com/Odiethebest/Fair-n-Square/commit/9d3f440), "[RED] put the seeded submission times in the past", exists because a fixture date of 2026-12-06 "is still in the future on the machine that ran GREEN". Fixing it meant changing a test, and GREEN must not edit tests, so it got its own RED commit.

Here's where we bent the rule. In #57 and #60, RED and GREEN landed seconds to a few minutes apart, and no human reviewed the RED in between. #57's RED commits say so ("No human RED review: the session runs autonomously at Yunhong's request."), and both PR descriptions disclose it. But disclosing a skipped gate isn't the same as keeping it. A related lesson is in `CLAUDE.md`: when a new test passes on its first run, "temporarily break the implementation to prove the test can fail, revert, and say so in the commit; don't fake a RED."

Later, we re-ran five RED → GREEN pairs from both of us in temporary worktrees. Each RED failed with an `AssertionError` and none failed on syntax or import errors ([P3 evidence](https://github.com/Odiethebest/Fair-n-Square/blob/main/docs/p3-evidence/README.md)).

### Properties instead of examples

For the math, example tests aren't enough. The normalization rule has an invariant: shifting or scaling one judge's scores must not change any team's score. [`scoring.test.ts`](https://github.com/Odiethebest/Fair-n-Square/blob/main/src/domain/scoring.test.ts) checks it with fast-check for any shift in [-100, 100] and any scale factor in [0.1, 10]. A privacy property in [`team-results.test.ts`](https://github.com/Odiethebest/Fair-n-Square/blob/main/src/domain/team-results.test.ts) checks that a team's results "never include a judge ID, for any event".

### E2E on a phone, and proving it can fail

Judges score on phones, so our judge and team E2E specs run at a 375 × 812 viewport and check that no page scrolls sideways. A passing E2E test proves little unless you've seen it fail for the right reason. For the team results spec (#128), we pushed a commit that deliberately broke the rule under test. [`3f09d35`](https://github.com/Odiethebest/Fair-n-Square/commit/3f09d35) ranks teams by their raw mean instead of the normalized score, and its message says "Can-fail check only; the next commit reverts it. Do not merge alone." The E2E run on it, [47715660364](https://github.com/Odiethebest/Fair-n-Square/actions/runs/47715660364), failed exactly where it should: row #2 showed "Beacon" instead of "Comet". (We deleted that run's logs on December 8, along with those of other runs that had printed tokens from our Clerk test instance. The run page still shows the failed job.) The revert, [`9faa420`](https://github.com/Odiethebest/Fair-n-Square/commit/9faa420), records the result, and the next green run, [47715890587](https://github.com/Odiethebest/Fair-n-Square/actions/runs/47715890587), passed all four specs again. The test data was chosen so that the raw-mean order differs from the normalized order. A test that would pass either way checks nothing.

The organizer and judge specs got the same treatment, locally rather than in CI. Sorting by mean weighted score failed the organizer spec, and leaving out `submittedAt` failed the judge spec ([`docs/explore/61-e2e.md`](https://github.com/Odiethebest/Fair-n-Square/blob/main/docs/explore/61-e2e.md)).

### Mutation testing: who tests the tests?

Coverage tells you which lines ran, not whether a test would notice them breaking. CI fails below 70% line coverage. The PR that added the gate ([#107](https://github.com/Odiethebest/Fair-n-Square/pull/107)) measured 93.91%, and a later run on `main` reached 95.72% lines over 500 tests.

Stryker goes further. It mutates `src/domain` and runs the unit tests against each change ([PR #123](https://github.com/Odiethebest/Fair-n-Square/pull/123)). The score was **95.04%**: 783 mutants killed, 3 timed out, 39 survived, and 2 had no coverage. We checked that the break threshold really fails a run by temporarily raising it to 99 ("Final mutation score 94.92 under breaking threshold 99", exit 1).

One survivor led to a real fix. Removing `.sort(byName)` in the ranking code changed nothing the tests could see. A test with two teams wasn't enough, because V8's sort with a comparator that always returns -1 just reverses its input. It took three teams. The remaining survivors are documented one by one as accepted (comparator ties, seeded-shuffle internals, defensive code) in [`docs/explore/66-stryker.md`](https://github.com/Odiethebest/Fair-n-Square/blob/main/docs/explore/66-stryker.md). Stryker takes about 10 seconds but isn't in CI. We run it by hand when `src/domain` changes.

Skipping the RED review may save time in the short term, but I do not think it is a good default practice. An agent can write tests that fail for the wrong reason, such as an environment configuration problem rather than a missing feature. This became particularly clear when working with integration tests that required a separate PostgreSQL database. Intentionally committing failing tests also felt counterintuitive at first because I normally associate successful development with passing CI. However, the RED commit provides evidence that the expected behavior was not already implemented. Next time, I would verify the reason for each failure before allowing the agent to proceed to GREEN.

## 5. Guardrails

An AI writer works fast and doesn't get tired, so guardrails had to work without anyone remembering to use them.

### Hooks

[PR #85](https://github.com/Odiethebest/Fair-n-Square/pull/85) (issue #51) added three Claude Code hooks, which run in every permission mode:

- **`protect-evidence.mjs`** blocks edits to files git already tracks under `prisma/migrations/`, `docs/plans/` and the session-export folders. Those files are evidence, and a merged migration must never change. We chose "tracked by git" rather than "exists on disk" on purpose: the stricter rule would have blocked `--create-only` migrations, plan-mode drafts, and the plan index.
- **`format-file.mjs`** runs Prettier on every file Claude writes.
- **`stop-tests.mjs`** runs `npm test` when `src/` has uncommitted changes, and blocks Claude from stopping if the tests fail, with the reminder "don't edit or weaken a test to make it pass."

The PR shipped with 49 tests for the hooks themselves, and CI runs them. The hooks README calls them "workflow guardrails, not a security boundary," and that's accurate: Bash commands never reach them, and they didn't cover a worktree a session had moved into (#91, above).

### A read-only security reviewer

The `security-reviewer` sub-agent ([PR #101](https://github.com/Odiethebest/Fair-n-Square/pull/101)) reviews a diff against our OWASP-based rules. Its tools are only Read, Grep and Glob, because "Claude Code's `tools` field can't limit Bash to read-only commands, and Bash can change files." A test fails if anyone adds a tool.

To find out whether it works, we gave it a negative control: a diff, never pushed, with seven planted problems. They were:

- a query that only called `requireUser()`
- `$queryRawUnsafe` with string interpolation
- a server-side `fetch` of a team-supplied URL
- `dangerouslySetInnerHTML`
- results with judge IDs before release
- a logged invite token
- an unvalidated `teamId`

It reported all seven, each with the right location, plus one reasonable question. We also learned its limits: two runs on the same PR gave different answers, so one run isn't a complete review.

Its most valuable output was a question, not a finding. On the judge-scoring PR, it asked whether the lock re-check could miss an event being closed mid-submission. It could. RED [`d981302`](https://github.com/Odiethebest/Fair-n-Square/commit/d981302) reproduced the race ("Fails today with 'finished' instead of 'waiting'"), and GREEN [`d418491`](https://github.com/Odiethebest/Fair-n-Square/commit/d418491) fixed it by locking the event row inside the transaction.

### Secrets: assume someone will paste one

Our session exports are committed to a public repo, so a secret printed in a session would be published. We layered defenses:

- **Deny rules** in `.claude/settings.json` block reading env files and the common commands that print the environment.
- **An opt-in gitleaks pre-commit hook** ([PR #103](https://github.com/Odiethebest/Fair-n-Square/pull/103), #58) blocks a commit even when gitleaks isn't installed. A CI job scans the full git history with a pinned, checksum-verified gitleaks.
- **Custom rules** ([PR #108](https://github.com/Odiethebest/Fair-n-Square/pull/108), #105): an audit found gitleaks' defaults missed Postgres URLs with passwords and Claude OAuth tokens. We added two rules, and a CI step generates random samples on every run and fails unless both rules (and a default one) still catch them.
- **A container test** ([#113](https://github.com/Odiethebest/Fair-n-Square/pull/113)) showed the hook blocking a synthetic GitHub token with the secret redacted, and still blocking with gitleaks removed from `PATH`.

### CI and the AI reviewer's own access

CI runs nine jobs on every PR: format, lint, typecheck, unit tests, hook tests, integration tests against Postgres, coverage, `npm audit --audit-level=high`, and the gitleaks scan. CodeQL runs separately. Deploy and E2E secrets go only to the steps that need them, never to a whole job, and tests in `.github/tests/` check that.

The automated reviewer needed guardrails too. On one run, GitHub withheld its output as possibly containing a secret. The cause was never proven, but we revoked and rotated the token anyway. Then [PR #111](https://github.com/Odiethebest/Fair-n-Square/pull/111) (#110) cut the reviewer down to the Read tool only. A step before it writes the PR data to files, and a check step after it fails the job unless the session used only Read. While #110 was being written, the security reviewer found two holes in its first draft that local tests confirmed, including that a "read-only" search command could print `.git/config`. That's why our security rules now say, in so many words: "Don't give the review a shell back."

The guardrail I found most valuable was the separation between test and production environments, especially when agents needed to interact with databases or authentication services. Using isolated worktrees and dedicated local test databases reduced the risk of one task interfering with another. Human approval checkpoints sometimes felt like overhead, particularly when the agent repeatedly stopped for confirmation during straightforward tasks. However, I learned that these checkpoints are important for consequential actions such as pushing changes, merging pull requests, or accessing sensitive configuration. I would keep those protections while reducing unnecessary approval requests for low-risk, reversible operations.

When GitHub held back the review output, we couldn't see the string that triggered the warning. I rotated the token because we couldn't rule out exposure. For the follow-up, the workflow already had everything Claude needed: the PR description, the issue, and the diff. We could write those to files, give Claude Read, and check the tool list after every run ([issue #110](https://github.com/Odiethebest/Fair-n-Square/issues/110)).

## 6. Takeaways

**What worked**

- **Business rules as pure functions.** Keeping scoring, assignment and visibility in a framework-free `src/domain` made them testable with properties and mutations, and that's where the AI's speed was safest.
- **Negative controls everywhere.** A test, a hook or a reviewer agent you've never seen fail is a hope, not a check. The deliberately failing E2E commit, the planted-bug diff and the raised Stryker threshold each told us more than a green run.
- **Evidence-based reviews.** Requiring a `file:line` or a failing test for every finding kept AI reviews from producing confident noise.
- **A CLAUDE.md that records mistakes.** One dated line per lesson was cheap to write and stopped repeats.

**What didn't**

- **Review as a courtesy, not a gate.** Our rules said a human signs off before merge. Nothing enforced it, so under deadline it didn't always happen.
- **Skipped RED reviews.** Running TDD autonomously kept the commit shape but lost the human checkpoint that makes RED meaningful.
- **Evidence fell behind.** Session exports and standups lagged the code, and catching up cost more than keeping up would have.

**Lessons we'd keep**

1. Make every gate mechanical. If a rule matters, branch protection, a hook or a CI job should enforce it.
2. Prove each check can fail before trusting that it passes.
3. An AI answering a checkpoint is not a sign-off, and an AI reviewer is input, not a decision.

My most important lesson is that AI-assisted software engineering is not simply about generating code faster. It is about designing a process in which an agent's work can be independently verified. Clear requirements, meaningful tests, isolated environments, review evidence, and human accountability are all necessary parts of that process. I now see my role less as someone who asks an AI to implement features and more as an engineer who defines constraints, evaluates evidence, and takes responsibility for the final result.

Put branch protection in place before the first PR. I had already written down that we owed each other a review, and I still merged six PRs while trying to clear the backlog. Next time, I want the merge button to wait for my partner when I'm tempted to move on.

---

## AI disclosure

This post was drafted with Claude Code (Claude Opus 5.5) in Yunhong's session. Read-only research agents checked the claims against the repository and GitHub first. After Ziqi's review, Claude Code in Ziqi's session corrected the facts that review found wrong. The draft left bracketed placeholders for Yunhong's and Ziqi's own reflections, which Claude was told not to invent, and each of us has since filled in our own:

- **Yunhong's six paragraphs** (about 590 words) are her own writing. Claude Code only put them in place ([PR #136](https://github.com/Odiethebest/Fair-n-Square/pull/136)).
- **Ziqi's five paragraphs** (about 300 words) are about 80% AI-drafted, by Ziqi's estimate: Codex helped Ziqi draft them ([PR #146](https://github.com/Odiethebest/Fair-n-Square/pull/146)). Ziqi also supplied the sentence in section 3 on branch protection's status on December 9. Claude Code in Ziqi's session put that text in place, turned its two bare links into Markdown links, formatted `/fix-issue` as code, and made its apostrophes straight to match the rest of the post.
- **The rest** was drafted by Claude Code. Counted by words, about 80% of the post is AI-drafted.

Before publishing, Claude Code in Ziqi's session made the fixes from Yunhong's pre-publication review: it removed the draft banner, updated the `CLAUDE.md` commit count, added a source for the branch protection sentence, noted the deleted run logs in section 4, and rewrote this disclosure. The code described here was also mostly written by Claude Code, with both of us planning, reviewing, and making the decisions, as the commit trailers and PR disclosures in the repo record.
