# Sprint 1 planning

- **Dates:** Thursday 2026-12-03 to Sunday 2026-12-06
- **Written:** 2026-12-03 by Ziqi with Claude Code. Yunhong reviews it in this PR.
- **Milestone:** Sprint 1. The plan for both sprints and the work split are in #37.
- **Standups:** #49

## Sprint goal

By the end of 12/6:

- The CI pipeline and the Claude Code setup (hooks, a sub-agent, a second skill) are in place.
- The data model for the remaining stories is merged.
- The current app deploys to production.
- Yunhong has submitted HW5.

This clears the way for Sprint 2 (12/7–12/9), which builds the main path and the deliverables.

## Where we start

- **On `main`:**
  - US1: create an event with a weighted rubric
  - the domain for US7: weighted score, per-judge normalization, and ranking
  - the `/events` list and a read-only manage page
  - `requireUser` and `requireEventRole`
  - security headers
  - the home page
- **Schema:** only `Event`, `Criterion`, and `EventMember`.
- **Claude Code:**
  - CLAUDE.md with one `@import`
  - auto-memory
  - `/fix-issue` taken from v1 to v2 (Ziqi's HW5)
  - the Playwright MCP server in `.mcp.json`
- **Not there yet:** hooks, sub-agents, CI, and deploys.
- **Commits on `main`:** about 75 from Ziqi and 30 from Yunhong.

## Backlog

| Issue                                     | Owner   | Target       | Why this sprint                                              |
| ----------------------------------------- | ------- | ------------ | ------------------------------------------------------------ |
| #48 Sprint 1 planning and retro           | both    | 12/3, 12/6   | Pair process                                                 |
| #49 Sprint 1 standups                     | both    | daily        | Pair process                                                 |
| #38 Data model                            | Ziqi    | PR 12/4 a.m. | Unblocks most issues. Yunhong's HW5 run 1 reviews it         |
| #50 CLAUDE.md modules and C.L.E.A.R.      | Ziqi    | 12/4         | Reviews need the C.L.E.A.R. definition                       |
| #51 Hooks                                 | Yunhong | 12/4         | Claude Code requirement, and it helps every later PR         |
| #52 Yunhong's HW5: skill v1 → v2 and MCP  | Yunhong | 12/4–12/6    | HW5 is due 12/6, and the skill is the project's second skill |
| #39 Integration tests and factories       | Ziqi    | PR 12/5 a.m. | Every new action needs role tests. HW5 run 2 reviews it      |
| #40 Demo seed                             | Ziqi    | 12/5         | Data for the pages, the E2E tests, and the video             |
| #53 CI workflow                           | Yunhong | 12/5         | Pipeline stages, and the deploy waits on it                  |
| #54 security-reviewer sub-agent           | Yunhong | 12/5         | Agent requirement and a security gate                        |
| #55 Vercel preview and production deploys | Ziqi    | 12/5         | Production has to be live before the video                   |
| #56 AI PR review                          | Ziqi    | 12/5         | Pipeline stage                                               |
| #41 Event status transitions              | Ziqi    | 12/6         | Main path. Built in a worktree in parallel with #42          |
| #42 Teams, invites, and `/join/[token]`   | Ziqi    | 12/6         | Main path. Built in a worktree in parallel with #41          |

## Day by day

| Day      | Ziqi                                                                                  | Yunhong                                                                                  |
| -------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Thu 12/3 | Replan (#37, #48–#66), this planning, first standup; start #38                        | Confirm the HW5 names in PR #36; create a GitHub token for the MCP server; first standup |
| Fri 12/4 | Open #38's PR in the morning; set up Vercel, Neon, Clerk, and the GitHub secrets; #50 | Skill v1 and the MCP server; run 1 reviews #38; #51                                      |
| Sat 12/5 | Open #39's PR in the morning; #40; #55 and #56; first production deploy               | Run 2 reviews #39; skill v2 with #54; #53                                                |
| Sun 12/6 | #41 and #42 in parallel worktrees; Sprint 1 retro                                     | Run 3 reviews #40 or #41; HW5 docs, retrospective, and submission; Sprint 1 retro        |

## Dependencies and risks

- **Yunhong's HW5 runs review Ziqi's PRs.** #38 has to be open by the morning of 12/4, #39 by the morning of 12/5, and #40 or #41 by the morning of 12/6. If one is late, that run reviews an already-merged PR instead.
- **The deploy (#55) waits on human setup and on CI.** The setup is Vercel, Neon, Clerk, and the GitHub secrets, all on 12/4. CI is #53.
- **Clerk:** production uses the development instance's keys for now (decided 12/3), so we don't need our own domain.
- **Migrations:** #38 is the only migration planned for this sprint, and at most one PR with a migration is open at a time.
- **Shared files:** `.claude/settings.json` (#51), `.mcp.json` (#52), and `CLAUDE.md` (#50, PR #36) change only in small PRs. Tell the other person first.
- **Contribution balance:** Yunhong's sprint is mostly HW5, so the commit gap narrows mainly in Sprint 2. In this sprint she reviews Ziqi's PRs.

## How we work

- Each of us posts one standup a day on #49 (Done, Next, Blockers).
- The partner reviews every PR with a C.L.E.A.R. comment before it merges. #50 adds the definition.
- #41 and #42 are built at the same time in two git worktrees, and both sessions are exported.
- Every PR meets the Definition of Done in CLAUDE.md, including the AI disclosure.

## Done when

Every Sprint 1 issue is closed, or the retro moves it to Sprint 2 and says why.
