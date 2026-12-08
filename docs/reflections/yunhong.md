# Reflection: Yunhong

## 1. Project Motivation

I often take part in hackathons and coding competitions, and I have always wondered what happens behind the scoring. As a participant, I only see my final score and ranking, not how judges are assigned, how scores are calculated, or how unusual scores and conflicts of interest are handled. Fair-n-Square let me see judging from the organizer's side and how software can make it fairer and more transparent.

## 2. C.L.E.A.R. and Prompt Engineering

At first, I misunderstood C.L.E.A.R. I found different interpretations online and in the course slides, and my HW5 `/clear-review` skill used one that did not match the course definition. The agent followed it carefully: its reviews looked complete but missed the course requirements, and one suggested a rebase that went against our workflow. I went back to the course materials, and my teammate and I agreed on Context, Logic, Evidence, Architecture, and Risk. I updated the skill to state our project constraints, require evidence for each finding, and keep a human approval step. A clear instruction can still be wrong, so the definition itself must be correct, not just clearly written.

## 3. Independent Verification

Issue #46, the progress board, changed my belief that passing tests meant a working feature. Our plan assumed Clerk returns a 404 for signed-out requests. The integration tests used a Clerk stub that just throws for a signed-out caller, so they could not show what Clerk really sends. The security review could not check runtime behavior either. In Playwright browser verification, Claude found that Clerk actually returned a 307 redirect, causing a CORS error and an infinite retry loop. We fixed it with new RED and GREEN commits. Code and tests that share a wrong assumption agree and are both wrong. A stub only checks what we already believe, so verifying the real user flow is a separate step that tests cannot replace.

## 4. TDD and Human Review

Before implementing a feature, we should know how to verify it. I used to care mostly about speed and passing tests. Now I know tests can be wrong too: an agent that writes both the code and the tests can carry one mistaken assumption into both. A human should review the RED tests before GREEN to confirm they cover the acceptance criteria, edge cases, and error cases. Mutation testing adds another check: by making small changes to the code and confirming the tests fail, it shows whether they catch bugs rather than just raise coverage.

## 5. Worktree Isolation and Multi-Agent Development

I found multi-agent development very convenient. Git worktrees gave each Claude Code session its own working directory and branch, so parallel agents never touched each other's uncommitted changes. For #45 and #46, each session also had its own local test database, and one agent kept developing while another waited for CI or review. This only works when tasks are clearly scoped: worktrees isolate files during development, but agents changing the same module still conflict at merge time.

## 6. Most Important Lesson

My job is not just to ask AI to generate code but to manage the process around it. I now make sure requirements and definitions are correct before an agent starts, because a well-written but wrong instruction leads to confident wrong work. I want RED-stage test review and real-environment checks like Playwright to be routine, and I will keep using worktrees with clear task boundaries. I now treat an AI agent like a fast teammate whose work still needs clear goals, evidence, and review.

---

_AI disclosure: I used ChatGPT and Claude Code (Claude Opus 5.5) substantially while writing this reflection. ChatGPT helped me brainstorm ideas, drafted initial text that I revised, translated parts of my writing into English, and edited grammar and conciseness. Claude Code also helped brainstorm topics, wrote an earlier full draft that I replaced, proposed the six-section structure with evidence references from the repository, and then edited my revised text for conciseness, grammar, structure, and terminology while checking its facts against the repository. The experiences, opinions, and conclusions are mine, and I reviewed and approved the final text._
