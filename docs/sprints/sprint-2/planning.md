# Sprint 2 planning

- **Dates:** Monday 2026-12-07 to Wednesday 2026-12-09
- **Written:** 2026-12-06, the day before the sprint starts. Ziqi with Claude Code wrote the facts (from GitHub and git, as of 12/6, 14:30 PST) and Ziqi's parts. Yunhong with Claude Code wrote Yunhong's rows, Yunhong's day-by-day column, and the proposals the same evening. Ziqi accepted every proposal in review on 12/6, and the plan merged that evening, so Yunhong's C.L.E.A.R. review of Ziqi's parts comes after the merge, on 12/7.
- **Milestone:** Sprint 2. The plan for both sprints and the work split are in #37.
- **Sprint 1 retro:** [../sprint-1/retro.md](../sprint-1/retro.md)
- **Standups:** #126
- Times are Pacific. GitHub shows UTC, so an evening post there reads as the next day.

## Sprint goal

By the end of 12/9:

- The deliverables are out: the blog post is published, the 5–10 minute video is up, both reflections are in `docs/reflections/`, the Showcase form is submitted, and the README links the blog and the video (#65, #64).
- At the 12/8 evening freeze, production runs the whole main path. After the freeze, only docs and fixes merge.
- Every PR merges with the partner's C.L.E.A.R. review on GitHub, and branch protection on `main` enforces it.
- Each of us posts a standup on 12/7, 12/8, and 12/9.
- Yunhong leads the remaining code, so the contribution gap narrows.

## Where we start

As of 12/6 at 14:30.

- **Main path:** all seven steps of #37's main path are on `main` and in production:
  - creating an event (US1)
  - teams and invites (#42)
  - opening judging (#41)
  - automatic assignment (#43)
  - scoring on a phone (#57)
  - ranking and release (#41, #59)
  - team results (#60)
- **Pipeline:** the latest commit on `main`, `0dc6dc6`, passed `CI`, `E2E`, `CodeQL`, and `Deploy`.
- **Tests:**
  - The organizer E2E test (#61) and the judge E2E test at 375 px (#62) both pass in the `E2E` job.
  - The coverage gate fails CI below 70% (#63).
  - Stryker scored 95.04% on `src/domain` (#66).
- **Claude Code:** two skills taken from v1 to v2 (`/fix-issue` and `/clear-review`), three hooks, the `security-reviewer` sub-agent, MCP servers in `.mcp.json`, and two parallel worktrees (#41, #42).
- **Sprint 2 issues already done:** #43, #57, #58, #59, #60, #61, #62, #63, #66 (optional), and #82. The README (#64) is merged except for the blog and video links.
- **Not started:** everything in #65.
- **Carried over from the Sprint 1 retro:**
  - `main` requires 0 approvals and no checks.
  - Ziqi's PRs #108, #111, #116–#119, #121, #123, and #124 merged without a partner review.
  - Ziqi's session exports for #43, #59, #61, #64, #66, #105, #109, and #110 aren't in `docs/sessions/`.
  - The retro on `main` still has six `[Yunhong: …]` and `[Both: …]` parts.
- **Commits on `main`** (not counting merges): 214 from Ziqi and 83 from Yunhong, 72% and 28%.

## Backlog

| Issue                                       | Owner   | Target                                    | Why this sprint                                                                                 |
| ------------------------------------------- | ------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------- |
| #125 Sprint 2 planning and retro            | both    | 12/6, 12/9                                | Pair process                                                                                    |
| #126 Sprint 2 standups                      | both    | 12/7, 12/8, 12/9                          | Pair process. The sprint has 3 days, so nobody can miss one                                     |
| #65 Blog, video, reflections, and Showcase  | both    | 12/9                                      | Required deliverables                                                                           |
| #64 README: blog and video links            | Ziqi    | 12/9                                      | Its last open criterion. Waits on #65's links                                                   |
| #47 Team members edit their project details | Yunhong | 12/7                                      | First optional story in #37's order. `Team` already has the fields, so no migration is expected |
| #44 Anomaly flags                           | Yunhong | 12/8, by noon                             | Pure domain, built test-first. Starts on 12/7 after #128 and #47, in its own worktree           |
| #46 Live progress board                     | Yunhong | 12/8, before the freeze                   | Needs #44. The smaller version (`router.refresh()` every 5 seconds) is acceptable               |
| #128 E2E: a team sees its results           | Yunhong | 12/8, before the freeze                   | The testing strategy plans one happy path per role, and the team's is missing                   |
| #45 Conflicts of interest                   | Yunhong | only if its questions are settled on 12/7 | Its open questions change #43's assignment and the visibility rules                             |

**Team E2E test:** kept as #128 (opened 12/6), owned by Yunhong, target 12/8 before the freeze.

**Yunhong's rows (Yunhong with Claude Code, 12/6):**

- **Order:** #128 and #47 first, then #44. #46 goes ahead only if #44 has merged by 12/8 at noon, in the smaller version (a server-rendered page refreshed every 5 seconds with `router.refresh()`). #45 stays out unless Ziqi and Yunhong settle its three questions on 12/7. All four stories stay optional, as in #37.
- **#47's open questions, decided by Yunhong:** a team can edit its description, table number, and demo URL in `DRAFT` and `JUDGING`, and they're read-only from `CLOSED`. Only organizers rename a team (#42's rules). Ziqi agreed in review (12/6).
- **#44's open question, decided by Yunhong:** "the same weighted score" for the flat flag means within 1e-9, ranking's tolerance. Ziqi agreed in review (12/6). The rule goes into `docs/claude/domain-rules.md` with #44's PR.

Not in an issue, but due this sprint:

| What                                                                                     | Who                      | By            |
| ---------------------------------------------------------------------------------------- | ------------------------ | ------------- |
| Branch protection on `main`: 1 approval and the `CI` and `E2E` checks                    | Ziqi                     | 12/7, morning |
| Ziqi's missing session exports in `docs/sessions/`                                       | Ziqi                     | 12/7          |
| Walk the main path in production before the freeze, and record the app part of the video | Ziqi                     | 12/8, evening |
| Demo accounts in production (see the risks)                                              | Ziqi and Yunhong (below) | 12/8          |

## Day by day

| Day      | Ziqi                                                                                                                        | Yunhong                                                                                                                              |
| -------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Mon 12/7 | Branch protection; standup; file the missing session exports; review Yunhong's PRs, one with `/clear-review`                | Review this PR; standup; #128 and #47 in two worktrees, #47 with `/fix-issue`; then #44 (pure domain), in its own worktree           |
| Tue 12/8 | Standup; reviews; reflection; blog draft in `docs/blog/`; video script; evening: the production walk-through and the freeze | Standup; #44 merged; #46 only if #44 merged by noon; reviews of Ziqi's PRs; feature PRs merged before the freeze; then my reflection |
| Wed 12/9 | Standup; record the video; publish the blog; README links (#64); Showcase form; Sprint 2 retro                              | Standup; my blog sections and video parts; Sprint 2 retro                                                                            |

**Agreed on 12/6** (Yunhong proposed these, and Ziqi accepted each in review):

- **Blog split:** Yunhong writes the testing sections (TDD with an AI writer, E2E at 375 px, mutation testing) and the guardrails section (hooks, `security-reviewer`, gitleaks). Ziqi writes the intro, CLAUDE.md and skills, and the writer/reviewer section. We write the takeaways together.
- **Video split:** Ziqi records the organizer path and the CI and deploy part. Yunhong records the judge and team paths at phone width and the Claude Code part (hooks, the agent, MCP).
- **Demo accounts:** Ziqi creates the production event and its organizer account during the 12/8 walk-through. Yunhong signs in as a judge and as a team member, from two separate accounts, because a team member can't also judge. The demo event sets 2 judges per team (k = 2), because it has two judges: Yunhong's judge account and Ziqi, who also joins through the judge link (organizing doesn't block judging). With the default k = 3, assignment would refuse every team. A team needs no members to be judged, so the event can have three or more teams for a ranking worth showing, with Yunhong's team account in one of them.
- **Review speed:** a PR gets its first review within 3 hours between 09:00 and 21:00. On 12/8, feature PRs open by 17:00.
- **Freeze time:** the last feature merge is at 20:00 on 12/8.

## Dependencies and risks

- **The freeze (12/8, evening).** A feature that hasn't merged by then leaves the project. We record the app part of the video after the freeze, so the video shows what production runs.
- **Branch protection makes every merge wait for the partner.** Review speed is agreed under "Day by day".
- **Demo data in production.** `npm run db:seed` never runs against production, so the video's event is built through the UI. A team member can't also judge, so it needs at least two accounts, and a ranking worth showing needs several judges and teams. With two judges, the event sets k = 2 (see "Day by day"). Production uses the Clerk development instance's keys (decided 12/3).
- **What waits on what:**
  - #46 waits on #44.
  - #64's last criterion waits on the blog and video URLs.
  - The Showcase form waits on the blog, the video, and a thumbnail.
- **Open questions:**
  - #47's and #44's are decided (see "Yunhong's rows"). Each issue's Explore note records the decision.
  - #45's three questions touch #43 and the visibility rules (Ziqi's files). We agree on them before its plan, or it stays out.
- **Migrations:** none expected. #47 uses `Team`'s existing fields, and #44 and #46 add no tables. If one comes up, at most one PR with a migration is open at a time.
- **Shared files:** `manage/page.tsx` gets only links (#46, #45). `.claude/settings.json`, `package.json`, and `CLAUDE.md` change only in small PRs, and we tell the other person first.
- **Contribution balance.** Yunhong leads the code this sprint. Ziqi reviews, does the human setup, and writes Ziqi's own parts of #65.
- **Worktrees.** Start each parallel session inside its own worktree, after `npm ci` there, so the hooks cover it (#91).

## How we work

- Each of us posts one standup a day on #126 (Done, Next, Blockers), on the Pacific day it describes. Never post one for an earlier day.
- No merge without the partner's C.L.E.A.R. review as a GitHub PR review. The AI review is input to it, not a replacement. A review Claude drafts counts only after the reviewer has checked it, and a human signs off (`docs/claude/clear-review.md`).
- Each of us uses the other's skill at least once: Ziqi runs `/clear-review` on one of Yunhong's PRs, and Yunhong runs `/fix-issue` on #47 or #44.
- Each session export goes into `docs/sessions/` on the day of its PR.
- Every PR meets the Definition of Done in CLAUDE.md, including the AI disclosure.

## Done when

Every Sprint 2 issue is closed, or the Sprint 2 retro says why it isn't. Every box in #65 is checked by 12/9, and #37 closes after the retro.
