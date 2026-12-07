# Sprint 1 retrospective

- **Dates:** Thursday 2026-12-03 to Sunday 2026-12-06
- **Written:** 2026-12-06 by Ziqi and Yunhong. Claude Code drafted the facts from GitHub and git (as of 12/6, 13:00 PST); each of us wrote or checked our own parts.
- **Planning:** [planning.md](planning.md) · **Standups:** #49 · **Milestone:** Sprint 1
- Times are Pacific. GitHub shows UTC, so an evening merge there reads as the next day.

## Sprint goal: did we meet it?

| Goal                                                                   | Result                                                                                                                                                                                                                                                                                                                                                  |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CI pipeline and Claude Code setup (hooks, a sub-agent, a second skill) | Yes. Hooks (#51, PR #85), CI (#53, PR #99), the `security-reviewer` sub-agent (#54, PR #101), Vercel deploys (#55, PR #86), and the AI review (#56, PR #87). From Sprint 2 we also added gitleaks and CodeQL (#58, PR #103) and the coverage gate (#63, PR #107). The second skill is Yunhong's, tagged `yunhong-skill-v1` and `yunhong-skill-v2` (#52) |
| Data model merged                                                      | Yes: #38, PR #68, on 12/3 (target 12/4 a.m.)                                                                                                                                                                                                                                                                                                            |
| The current app deploys to production                                  | Yes. The first deploy from `main` used the temporary manual trigger on 12/5 at 09:47. The first automatic one, after CI passed, came on 12/5 at 16:07, once #53 merged. #105 removed the manual trigger (PR #108), so production now deploys only from `main` after CI. The latest deploy is `a07d5c8` (12/6, 12:38)                                    |
| Yunhong submits HW5                                                    | Yes: Yunhong closed #52 after submitting HW5 on 12/5 (confirmed by Yunhong). Tags `yunhong-skill-v1` (`4fadbdf`) and `yunhong-skill-v2` (`c98298e`) are on origin.                                                                                                                                                                                      |

## Backlog at the end of the sprint

| Issue                                   | Owner   | Target       | Result                                              |
| --------------------------------------- | ------- | ------------ | --------------------------------------------------- |
| #48 Sprint 1 planning and retro         | both    | 12/3, 12/6   | Planning merged 12/3 (PR #67); this retro on 12/6   |
| #49 Sprint 1 standups                   | both    | daily        | Short of 3 each (see below); closed with this retro |
| #38 Data model                          | Ziqi    | PR 12/4 a.m. | Merged 12/3 (PR #68)                                |
| #50 CLAUDE.md modules and C.L.E.A.R.    | Ziqi    | 12/4         | Merged 12/3 (PR #69)                                |
| #51 Hooks                               | Yunhong | 12/4         | Merged 12/4 (PR #85)                                |
| #52 Yunhong's HW5                       | Yunhong | 12/4–12/6    | Closed 12/5                                         |
| #39 Integration tests and factories     | Ziqi    | PR 12/5 a.m. | Merged 12/3 (PRs #70, #71)                          |
| #40 Demo seed                           | Ziqi    | 12/5         | Merged 12/4 (PR #81)                                |
| #53 CI workflow                         | Yunhong | 12/5         | Merged 12/5 (PR #99)                                |
| #54 security-reviewer sub-agent         | Yunhong | 12/5         | Merged 12/5 (PR #101)                               |
| #55 Vercel deploys                      | Ziqi    | 12/5         | Merged 12/4 (PR #86)                                |
| #56 AI PR review                        | Ziqi    | 12/5         | Merged 12/4 (PR #87)                                |
| #41 Event status transitions            | Ziqi    | 12/6         | Merged 12/4 (PR #89), in its own worktree           |
| #42 Teams, invites, and `/join/[token]` | Ziqi    | 12/6         | Merged 12/5 (PR #100), in its own worktree          |

Every planned issue is closed, or closes with this retro. Nothing moves to Sprint 2.

**Pulled in from Sprint 2:** automatic assignment (#43, PR #116), judge scoring on a phone (#57, PR #104), gitleaks and CodeQL (#58, PR #103), ranking and release (#59, PR #117), team results (#60, PR #106), Playwright and the organizer E2E test (#61, PR #119), the coverage gate (#63, PR #107), and the CSP fix for Clerk Protect (#82, PR #84). All seven steps of #37's main path are now on `main`, two days before the 12/8 freeze.

**Not planned, but done:**

- the docs index (#74)
- the README (#64, a Sprint 2 item; it still needs the blog and video links)
- a debug pass of `main` (#78)
- the worktree hooks note (#91)
- fewer permission prompts (#94, #97)
- the live app link (#96)
- the secret-leak audit and its fixes (#105, #109, #110)
- the P3 evidence and 375 px browser checks (#112)

## What went well

- **Ziqi:**
  - Every Sprint 1 issue I owned merged on or before its target. #41 and #42 were two days and one day early, so the parallel worktrees happened on 12/4–12/5 instead of 12/6.
  - With #43, #59, and #61 pulled forward, the organizer's half of the main path is on `main` and in production.
  - The test-first evidence is in the history. Each `[RED]` commit records its failing run. When a test passed on its first run, a temporary mutation proved it could fail (#41, #43, #59, and #61's follow-up PR #120).
  - The security work found no leaked secret. It closed the gaps: gitleaks rules for our two missing formats (#105), the AI review reduced to the Read tool (#110), and `VERCEL_TOKEN` only in the two steps that use it (#109).
- **Yunhong:**
  - My three planned Sprint 1 issues merged on their target days: hooks (#51, PR #85, 12/4), the CI workflow (#53, PR #99, 12/5), and the `security-reviewer` sub-agent (#54, PR #101, 12/5).
  - I pulled Sprint 2 work forward: the CSP fix for Clerk Protect (#82, PR #84) on 12/4, then gitleaks and CodeQL (#58, PR #103), judge scoring on a phone (#57, PR #104), team results (#60, PR #106), and the coverage gate (#63, PR #107) on 12/5. I built #82, #57, and #60 test-first: my Sprint 1 commits on `main` include 8 `[RED]` and 7 `[GREEN]` for them. #58 and #63 are CI and config work, with no `[RED]` or `[GREEN]` commits. A re-run of the pairs for #57 and #60 showed each RED failing only on assertions ([P3 evidence §2](../../p3-evidence/README.md#2-red--green-history-re-run)).
  - The `security-reviewer` sub-agent found a real bug. Its question on #104 led to a test-first fix (`d981302` → `d418491`) that locks the event row, so a judge's submit can't race the organizer closing judging. On #101, a planted `requireUser()`-only query was reported as a blocker.
  - The checks behind the work held up. Coverage on `main` reached 95.72% lines over 500 tests. The 375 px browser checks of the judge and team screens passed 22 of 22. The gitleaks pre-commit hook blocked a synthetic token, and it blocks when gitleaks is missing (PR #113).

## What didn't go well

- **Partner reviews came late, and only one way.**
  - The plan says the partner reviews every PR with a C.L.E.A.R. comment before it merges. No PR that merged before 12/5 at 16:00 got a review or comment from the partner before merging. #81 asked Yunhong for a review and said it would wait, then merged about 1.5 hours later without one.
  - Yunhong's HW5 runs drafted C.L.E.A.R. reviews of #68, #71, and #69 (`docs/hw5/yunhong/run1-review.md` to `run3-review.md`). The skill stops before posting, and #68 and #69 had already merged.
  - From 12/5 at 16:00, Yunhong's seven PRs (#99, #101, #103, #104, #106, #107, #113) each got a C.L.E.A.R. review from Ziqi's account before merging. Claude Code wrote them in Ziqi's session.
  - Of Ziqi's PRs, only #100 got one from Yunhong. It was AI-assisted, with her own checks listed as not done, and posted 4 minutes before the merge. #89 got a `security-reviewer` run after it merged. #108, #111, and #116–#119 merged with no partner review.
  - `main` still requires 0 approvals and no checks. #37 planned 1 approval plus the CI checks once #53 merged, and that didn't happen. So #119 could merge while its `E2E` job was red.
  - Why: we treated review as the last step of our own work, not as a gate before merging. With no approval required on `main`, a PR could merge as soon as its author was done. Yunhong was finishing HW5 until 12/5, and her HW5 runs drafted reviews of #68, #69, and #71 but stopped before posting. When her own PRs landed on the evening of 12/5, Ziqi reviewed them, but reviews of Ziqi's PRs didn't come back the other way.
- **Standups fell short.** #49 asks for 3 each by 12/6. Ziqi posted on 12/3 and 12/4, missed 12/5, and posts the third today. Yunhong's first was on 12/5, so she can reach 2 at most. Standups are never posted for an earlier day.
- **The AI review's token** (#105, #110). On 12/5, GitHub dropped an AI review's output on PR #108 as possibly containing a secret. Nothing from that run was kept, so the cause isn't proven. The likely cause is the job's own GitHub token, which the action writes into `.git/config`. Ziqi revoked and replaced `CLAUDE_CODE_OAUTH_TOKEN`, and #110 cut the review down to the Read tool with a check step after it.
- **The E2E job is red.** #61's harness and organizer test are on `main`, but the Clerk application for tests, its test user, and the GitHub secret and variables don't exist yet (Ziqi's human setup, target 12/7). The organizer test has never run end to end, and #62 waits on it.
- **Production first came from a preview run.** Vercel made #86's first preview the production deployment, and until #105 a manual trigger could deploy without CI.
- **Hooks don't cover a worktree that a session moved into** (#91). #41's session found this and ran Prettier and the checks by hand.
- **iCloud:** the main checkout sits in iCloud-synced `~/Documents`. On 12/3, `npm ci` and `db:generate` left " 2" copies that broke `typecheck`. The main checkout hasn't moved; the worktrees since #41 live in `/private/tmp`, outside iCloud.
- **Contribution balance:** non-merge commits on `main` went from about 75 (Ziqi) and 30 (Yunhong) on 12/3 to 200 and 78 on 12/6. The share barely moved (72% and 28%), and the gap grew from 45 to 122.
- **Session exports are behind.** Ziqi's sessions for #43, #59, #61, #105, #109, and #110 aren't in `docs/sessions/` yet.
- **My RED commits weren't reviewed before GREEN** in #104 and #106. I asked Claude Code to work through the steps without stopping. Both PR descriptions disclose it, and the AI review flagged it. On #104, a fix from Ziqi's review session, `8967cd8`, landed after the review without a second look; its message says so. My session export, PR #115, merged with no review.
- **Tooling friction on 12/5.**
  - Claude Code's auto mode refused some verification steps (running gitleaks over the repo, touching `.env`), so I ran them myself.
  - The GitHub MCP server didn't connect, because its token variable wasn't set in that shell.
  - The demo seed silently does nothing on Node 22, while the README said 20.9 or later ([P3 evidence §7, finding 1](../../p3-evidence/README.md#7-375-px-browser-checks-for-pr-104-57-and-pr-106-60)).

## What we change for Sprint 2

- **No merge without the partner's C.L.E.A.R. review on GitHub.** Turn on branch protection for `main` on 12/7: 1 approval and the CI checks, adding `E2E` once it is green. Yunhong reviews #120 (the #61 follow-up) first.
- **One standup per person per day, 12/7, 12/8, and 12/9,** on Sprint 2's standup issue. Sprint 2 has 3 days, so nobody can miss one.
- **The Clerk E2E setup on 12/7** (Ziqi), so #61's job goes green and #62 can start.
- **Contribution balance:** Yunhong owns #62 and her parts of #65 (blog, video, reflection). Ziqi takes #64's remaining links, the Clerk setup, and reviews of Yunhong's PRs. Yunhong reviews every one of Ziqi's PRs from Yunhong's own account. #120 and #123 merged before Yunhong's review, so those two reviews were posted after the merge, on 12/6.
- **Start each parallel session inside its own worktree,** after `npm ci` there (#91).
- **File each session export on the day of its PR.**
- **Stop after every `[RED]` commit for a human look before GREEN.** If a session is told not to stop, the PR says so, and the reviewer checks the RED runs first.
- **A commit that lands after a review gets a second look before merge.** That includes review fixes and session exports.

## Links

- Standups: #49
- Merged PRs, 12/3–12/6: #34, #36, #67, #68, #69, #70, #71, #72, #73, #75, #76, #77, #79, #80, #81, #83, #84, #85, #86, #87, #88, #89, #90, #92, #93, #95, #98, #99, #100, #101, #102, #103, #104, #106, #107, #108, #111, #113, #115, #116, #117, #118, #119
- Open at the end of the sprint: PR #120 (#61 follow-up) and this retro's PR
