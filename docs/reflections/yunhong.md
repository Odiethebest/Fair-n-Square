# Reflection: Yunhong

My part of Fair-n-Square was mostly the guardrails around an AI writer: hooks (#51), CI (#53), the read-only `security-reviewer` sub-agent (#54), secret scanning (#58), and the coverage gate (#63). I also built judge scoring (#57), team results (#60), their E2E tests, and the progress board (#46). Claude Code generated much of the implementation. I was responsible for the requirements, the product decisions, reviewing evidence, testing, and accepting the results.

## Structured output is not correct output

Version 1 of my `/clear-review` skill used "Concise, Logical, Explicit, Adaptive, Reflective" as its review headings. That is Leo S. Lo's prompt-design acronym, which came into the skill from interim headings in a handoff. Our course defines C.L.E.A.R. as Context, Logic, Evidence, Architecture, and Risk, and so does our own `docs/claude/clear-review.md`. Both v1 runs produced confident, well-organized reviews under the wrong headings, and one recommended rebasing a pushed branch, which our rules forbid. Version 2 hard-codes the five headings and checks project rules before recommending any process. The agent could review. I just hadn't grounded its instructions in the correct course material. Structured AI output looks trustworthy, but a correctly formatted response is not necessarily a correct one.

## Real browsers find what reading code misses

My best example of why real browser testing matters came from #46. The plan assumed Clerk answers a signed-out `fetch` with a 404, based on reading `auth.protect()`. The integration tests stub Clerk, and the `security-reviewer` found nothing, while noting that it couldn't check runtime signed-out behavior. During browser verification with Playwright, Claude found that a fresh signed-out browser actually got a 307 redirect to sign-in. `fetch` followed it, failed on CORS, and the board retried forever. No data leaked. The fix (`redirect: "manual"`, treating the redirect as "stop") went in as its own RED and GREEN commits. The plan, the integration tests, and the security review all missed the difference between assumed and actual runtime behavior. Only running the real thing showed it.

## Checkpoints only work if a human uses them

For #57, I let the session run RED and GREEN autonomously, and its RED commits disclose that no human reviewed them. Skipping that review may save time, but I don't think it is a good default: an agent can write tests that fail for the wrong reason. For #46, I stopped at RED and reviewed the evidence before approving GREEN. Review between partners had a similar weakness. Our Sprint 1 retro found that reviews flowed mostly one way. Even late in the project, I merged our blog PR (#136) myself after Ziqi approved it verbally, with no formal GitHub approval first. An approval that isn't recorded can't be checked later.

## Isolation is cheap insurance

#46 ran in its own git worktree, in a session started inside it, with two local databases that nothing else used. Starting the session there was a lesson from my own hooks. They resolve paths from the session's starting folder, so a session that moved into a worktree lost formatting and evidence protection (#91).

## What I'd keep

I now see my role less as someone who asks an AI to implement features and more as an engineer who defines constraints, verifies evidence independently, and takes responsibility for the final result.

---

_AI disclosure: Claude Code (Claude Opus 5.5) drafted this reflection from my blog paragraphs, my HW5 retrospective, and the repository record, then revised it to my instructions. I chose the topics, corrected the attributions, and approved the final text._
