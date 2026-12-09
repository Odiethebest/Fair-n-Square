# Sprint 2 retrospective

> **Written 2026-12-08, with facts as of 22:30 PST.** Claude Code drafted the facts below from GitHub and git in Yunhong's session (as of 12:15, updated at 22:30). Ziqi's parts are under "**Ziqi:**" and in her proposals (`5d7a244`). Yunhong's parts are under "**Yunhong:**". Ziqi approved Yunhong's parts on 12/8 (23:56). On 12/9 a commit from Ziqi's session made the fact fixes that review asked for and closed the rows that were still open; Ziqi confirmed each closed row. Ziqi merged this retro on 12/9, before Yunhong reviewed Ziqi's parts and that commit, so her review comes after the merge. **Dating:** #125 says this retro is "written by both of us on 2026-12-09". Ziqi agreed on #125 that we write and date it on 12/8 instead (see "Retro date").

- **Dates:** Monday 2026-12-07 to Wednesday 2026-12-09
- **Written:** 2026-12-08 by Ziqi and Yunhong. Claude Code drafted the facts from GitHub and git (as of 12/8, 12:15 PST, updated at 22:30 PST). Each of us gave our own experiences, opinions, and decisions for our parts, with AI help on the wording, as each commit and the PR's AI disclosure state. Ziqi reviewed Yunhong's parts before the merge. Yunhong's review of Ziqi's parts comes after it (see the note above).
- **Planning:** [planning.md](planning.md) · **Standups:** #126 · **Milestone:** Sprint 2
- Times are Pacific. GitHub shows UTC, so an evening merge there reads as the next day.

## Retro date

- #125's checklist: "`docs/sprints/sprint-2/retro.md`, written by both of us on 2026-12-09 … Each document is dated the day it is written."
- #37, How we work: "**Sprint docs:** … written on the day they are dated."
- Proposed change: write and date this retro on 12/8, because Yunhong has classes all day on 12/9. The sprint itself still runs through 12/9, and the 12/9 standups come after this retro.
- **Ziqi agreed** on #125 (12/8, 12:12): we write and date this retro on 12/8. Rows that change after the freeze and the video get updated tonight, still on 12/8, and Ziqi's parts go in on 12/8 too.

## Sprint goal: did we meet it?

| Goal (planning.md)                                                                                                                        | Result so far                                                                                                                                                                                                                                                                                                                                                                                |
| ----------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Deliverables out: blog published, 5–10 min video up, both reflections in `docs/reflections/`, Showcase submitted, README links (#65, #64) | Not yet. The blog draft is on `main` (#134, #136); unpublished. Yunhong's reflection merged 12/8 12:12 (PR #138). Ziqi accepted it as disclosed, noting that the AI help went beyond #65's wording; the PR description gives about 80% AI-generated. Ziqi's reflection, the video, the Showcase form, and the README links: not on a branch or PR as of 12/8 22:30, nor at the merge on 12/9 |
| Production runs the whole main path at the 12/8 evening freeze                                                                            | All seven steps are merged and deployed (Deploy green on `main` at `6403465`, and at `bdecb95` after the evening merges). A signed-in walk-through on production wasn't confirmed at 12/8 22:30; Ziqi confirmed it done on 12/9                                                                                                                                                              |
| Every PR merges with the partner's C.L.E.A.R. review, enforced by branch protection                                                       | Not met. See "PRs merged without a partner review". `main` reports `protected: true`, but with no required reviews: as of 12/8 22:00 it requires 0 approvals and no checks (Ziqi read the protection settings; the required checks show as off). Planned for 12/7 morning                                                                                                                    |
| Each of us posts a standup on 12/7, 12/8, and 12/9                                                                                        | Not met. Neither of us posted on 12/7. Ziqi posted 12/8 (10:53); Yunhong posted 12/8 (11:48)                                                                                                                                                                                                                                                                                                 |
| Yunhong leads the remaining code                                                                                                          | Yunhong wrote #128, #47, #44, #46, and #45, and the follow-ups #140 and #144 (see Backlog)                                                                                                                                                                                                                                                                                                   |

## Backlog at the end of the sprint

| Issue                                       | Owner   | Target                            | Result (12/8, 22:30)                                                                   |
| ------------------------------------------- | ------- | --------------------------------- | -------------------------------------------------------------------------------------- |
| #125 Sprint 2 planning and retro            | both    | 12/6, 12/9                        | Planning merged 12/6 (PR #127); this retro                                             |
| #126 Sprint 2 standups                      | both    | 12/7–12/9                         | 12/7: none. 12/8: both. 12/9: after this retro                                         |
| #65 Blog, video, reflections, Showcase      | both    | 12/9                              | Open (see Sprint goal)                                                                 |
| #64 README: blog and video links            | Ziqi    | 12/9                              | Open; waits on #65's links                                                             |
| #47 Team members edit their project details | Yunhong | 12/7                              | Merged 12/6 22:59 (PR #135) after one round of changes                                 |
| #44 Anomaly flags                           | Yunhong | 12/8, by noon                     | Merged 12/6 22:31 (PR #133)                                                            |
| #46 Live progress board                     | Yunhong | 12/8, before the freeze           | Merged 12/8 00:45 (PR #137)                                                            |
| #128 E2E: a team sees its results           | Yunhong | 12/8, before the freeze           | Merged 12/6 15:46 (PR #130)                                                            |
| #45 Conflicts of interest                   | Yunhong | only if its questions are settled | Merged 12/8 12:11 (PR #139) after one round of changes (`db318c6`) and Ziqi's approval |

**Not planned, but done or opened:**

- PR #140: the `authz_denied` follow-up Ziqi accepted in the #139 review. Yunhong sent the RED commit `2dd2e61` back (12/8 14:51) and approved the revised RED `e92e9dd` (15:51) before GREEN `1ae4ee9` (15:56). The times come from her session (`docs/sessions/2026-12-08-yunhong-pr-140-red-green.md:194`, `:557`), because #140 has no PR comments. Merged 12/8 21:52 after Ziqi's approval.
- PR #141: the CLAUDE.md conflict routes and the `docs/reflections/` index row, from Ziqi's #139 and #138 nits. Merged 12/8 12:12.
- PR #143 and PR #145: Yunhong's session exports (merged 12/8 14:14 and 21:52).
- PR #144: masks the Clerk tokens that `@clerk/testing` printed in public E2E logs (merged 12/8 21:54).

## PRs merged without a partner review

A partner review means a review from the other person's account submitted before the merge. Source: each PR's reviews on GitHub, as of 12/8. This table covers PRs merged after the Sprint 1 retro's list (#108, #111, #116–#119); #119 is carried over from that list.

| PR                                                          | Author  | Merged (PST) | Partner review before merge                                                     | After the merge                                                                             |
| ----------------------------------------------------------- | ------- | ------------ | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| #119 Playwright and the organizer path (#61) (carried over) | Ziqi    | 12/6 12:36   | none                                                                            | Claude-drafted review posted from Yunhong's account, 12/8 11:58; Yunhong's sign-off pending |
| #120 Clerk key check unit test (#61)                        | Ziqi    | 12/6 13:31   | none; the review from Ziqi's own account says "Yunhong hasn't reviewed this PR" | Yunhong's post-merge review (PR comment), 12/6 14:43                                        |
| #121 Sprint 1 retro (#48)                                   | Ziqi    | 12/6 14:21   | none                                                                            | —                                                                                           |
| #123 Stryker (#66)                                          | Ziqi    | 12/6 13:38   | none                                                                            | Yunhong's post-merge review (PR comment), 12/6 14:43                                        |
| #124 README drift (#64)                                     | Ziqi    | 12/6 14:21   | none                                                                            | —                                                                                           |
| #127 Sprint 2 planning (#125)                               | Ziqi    | 12/6 15:21   | none                                                                            | Yunhong's post-merge review, 12/6 16:32                                                     |
| #136 Yunhong's blog reflections (#65)                       | Yunhong | 12/7 12:44   | none; merged by Yunhong                                                         | —                                                                                           |

- The Sprint 2 planning carried over #108, #111, #116–#119, #121, #123, and #124 from Sprint 1. **It left out #120**, which Yunhong's #127 review flagged as a should-fix. **#127 itself** also merged before a partner review, against its own rule (`planning.md:16`, `:114`).
- Inside Sprint 2's dates (from 12/7), #136 is the one PR merged without a partner review.
- #142 (this retro) has Ziqi's approval of Yunhong's parts, but Ziqi merged it on 12/9 before Yunhong reviewed Ziqi's parts (`5d7a244`) and the 12/9 fix commit. Yunhong's review of them comes after the merge.
- **Why (Ziqi, for the six of Ziqi's):** I merged them on 12/6, the day before Sprint 2, to clear the Sprint 1 backlog before the sprint started. I also thought Yunhong already had too much to review. Nothing on `main` required an approval, so each PR merged as soon as I was done with it. That is the Sprint 1 retro's diagnosis, and the fix we planned for it (branch protection on 12/7) didn't happen either.
- **Why (Yunhong, for #136):** I do not remember the exact circumstances of merging PR #136. I may have believed that Ziqi had already agreed to the changes, but I cannot confirm that, and there was no formal approval recorded on GitHub.
- **Change (Ziqi's proposal):** branch protection is the first task of a sprint, not one of several tasks for its first day.
- **Yunhong:** agrees that branch protection should be configured at the beginning of the sprint.

## Commits one of us made on the other's PR

Each was disclosed in its commit message and done at the PR author's request or in review. None was independently reviewed before merge unless noted.

| PR (author)    | Commit               | By                           | What                                                                                                                                                                               |
| -------------- | -------------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| #122 (Yunhong) | `f675a3f`, `e3f4c7f` | Ziqi                         | Merged `main` in; noted that neither E2E spec had run yet                                                                                                                          |
| #127 (Ziqi)    | `ce9a0d5`            | Yunhong                      | Yunhong's parts of the Sprint 2 planning                                                                                                                                           |
| #134 (Yunhong) | `132c648`, `8f87d97` | Ziqi                         | Fact fixes in the blog draft from Ziqi's review. Yunhong checked them after the merge (comment on #134, 12/8)                                                                      |
| #135 (Yunhong) | `255164e`            | Ziqi                         | Team-details rules in `domain-rules.md`. Yunhong checked it on 12/7 and again on 12/8 (comments on #135)                                                                           |
| #139 (Yunhong) | `8e6eab4`            | Ziqi                         | Merged `main` into the branch after #137 and resolved three conflicts. Yunhong checked that all 34 changed files and both sides of each conflict were kept (comment on #139, 12/8) |
| #138 (Yunhong) | `8b18d85`            | Yunhong, co-authored by Ziqi | Ziqi's two review suggestions, applied word for word                                                                                                                               |
| #142 (Yunhong) | `5d7a244`            | Ziqi                         | Ziqi's parts of this retro (her sections and proposals). Not yet reviewed by Yunhong as of 12/8 22:30                                                                              |
| #142 (Yunhong) | the 12/9 fix commit  | Ziqi                         | The fact fixes from Ziqi's review of `1c9e8b4`, on lines Yunhong drafted, and the rows that were still open. Ziqi merged the PR before Yunhong reviewed this commit or `5d7a244`   |

## Follow-ups from Yunhong's post-merge review of #127

Besides #120 (above), the review raised four points:

1. **nit:** `judgesPerTeam` can be set only when an event is created, so the demo walk-through must create the event with k = 2. `planning.md:90` should say "when creating the event".
2. **nit:** `planning.md:104` says each issue's Explore note "records the decision", but #44 and #47 had no Explore note yet at the time. It should say "will record".
3. **nit:** `planning.md:4` says "the same evening" and "merged that evening", but the commit was 14:52 and the merge 15:21 PST.
4. **question:** the plan's 14:30 snapshot says E2E passes, while the Sprint 1 retro says the job was red and the Clerk setup was due 12/7. Neither doc records that the setup was done early.

**Ziqi's proposal** (for Yunhong to accept or change): record them here and leave `planning.md` as written, because sprint docs are written on the day they are dated (#37).

- **1:** the demo walk-through creates the event with k = 2. Done: Ziqi confirmed on 12/9 that the demo event was created with k = 2.
- **2 and 3:** correct as the review states them. No other doc changes.
- **4:** the Clerk setup was done early, on the afternoon of 12/6. `E2E` failed on `main` at 13:35 (`4816cbe`) and 13:38 (`180047f`). GitHub shows the E2E secret and variables set at 14:10, and the rerun of `180047f` passed at 14:13. The Sprint 1 retro's facts are as of 13:00, before the setup, and the plan's are as of 14:30, after it. Each was right at its own time, but neither says when the setup happened.

**Yunhong:** agrees to record the #127 follow-ups here without changing the original `planning.md` retroactively.

## Open product gap

- **A conflict that comes up after a judge has submitted can't be recorded,** and the score stays in the ranking. Ziqi accepted this for this release in the #139 review, on condition that it's listed as a follow-up: "an organizer action to void a conflicted submitted score". The judge's message now says so (`db318c6`). No issue or code exists for it yet.

## What went well

**Yunhong:**

- What went well was breaking the project into separate modules. Claude Code generated detailed implementation plans for each module, making the development process more structured and easier to follow.

**Ziqi:**

- **Yunhong's PRs got my review before they merged.** From 12/6 15:00 to 12/8 22:00, 15 of Yunhong's 16 merged PRs got my C.L.E.A.R. review and approval on GitHub before the merge. #136 is the one that didn't. Claude Code drafted each review in my session, and I made every decision.
- **The reviews changed the work.** #134, #135, and #139 each went through a round of changes, and #138 got two fact fixes:
  - #139: the judge's message for a conflict after submitting told them to ask the organizer, but the organizer's form refuses the same pair. The message now says the score stays (`db318c6`). The review also found that a judge or team from another event got the 404 without an `authz_denied` log. That became #140, which merged on 12/8.
  - #134: three wrong facts in the blog draft: the green E2E run, #82 counted as a skipped RED, and the commit count.
  - #135: the new team-details rules lived only in code, not in `domain-rules.md`.
- **E2E went green a day early.** I set up the Clerk test application, its test user, and the E2E secret and variables on 12/6 instead of 12/7. `E2E` first passed on `main` at 14:13 that day, on a rerun of `180047f`, and has passed on all 19 pushes since, through `bdecb95`. All three role paths run in it: organizer (#61), judge (#62, PR #122), and team (#128, PR #130).
- **The split worked for the code.** As planned, Yunhong led it and I reviewed. #128, #47, #44, #46, and #45 all merged before the 20:00 freeze; the last, #45, merged at 12:11. Yunhong's share of non-merge commits on `main` went from 28% when the plan was written (83 of 297) to 40.7% (150 of 369 at `bdecb95`, 12/8 22:00).

## What didn't go well

Facts to start from:

- Neither of us posted a 12/7 standup, so Sprint 2 reaches at most 2 standups each, short of the 3 each that the plan and #126 ask for ("By 12/9, each of us needs 3 comments"). (Sprint 1 ended with Ziqi 3, Yunhong 2.) Missed standups aren't posted later.
- Branch protection was planned for 12/7 morning, but as of 12/8 22:00 `main` still requires no approval, so #136 could merge without one (12/7 12:44).
- Missing session exports:
  - Ziqi's for #43, #59, #61, #64, #66, #105, #109, and #110 aren't in `docs/sessions/` (due 12/7).
  - Yunhong's are in `docs/sessions/` (PR #143 and PR #145). The #128 and #47 exports are partial: `/export` kept only the context after the session was compacted.
- The plan's skill cross-use isn't recorded on Yunhong's side: "Yunhong runs `/fix-issue` on #47 or #44" (`planning.md:115`). The #128 export holds the prompt for a separate #47 session, ending "Then type: /fix-issue 47" (`docs/sessions/2026-12-06-yunhong-issue-128.md:418-455`), but the #47 export is partial, and no session export records Yunhong invoking `/fix-issue`.
- #65 says of the reflections: "Claude only suggests structure and fixes grammar." The AI help on Yunhong's reflection (PR #138) went beyond that rule. The PR description discloses it (about 80% AI-generated), and Ziqi accepted the reflection as disclosed (12/8 12:11). That is a decision between the two of us, not instructor approval.
- The post-merge reviews posted from Yunhong's account on 12/8 (11:56–11:58) for #108, #111, and #116–#119 were drafted by Claude Code. Each says Yunhong's own check and sign-off is pending, and none is signed off as of 12/8 22:30.

**Yunhong:**

- Although the AI-generated implementation plans were detailed, the testing plans were not detailed enough, particularly regarding edge cases and failure scenarios.

**Ziqi:**

- **Branch protection slipped again.** It was mine for the morning of 12/7, and the Sprint 1 retro listed it as the first change. I forgot it: I put feature reviews and the deadline first, and it kept getting pushed back. As of 12/8 22:00, `main` still requires 0 approvals and no checks. With 1 approval required, #136 couldn't have merged without my review on 12/7.
- **I merged six of my own PRs without a partner review on 12/6:** #119, #120, #123, #121, #124, and #127, between 12:36 and 15:21. Two of them say not to: the Sprint 1 retro (#121) names the problem, and the Sprint 2 plan (#127) says no PR merges without the partner's review. Why: see "PRs merged without a partner review".
- **My fixes on Yunhong's PRs merged without a second look.** On 12/6, from my review session, I pushed `255164e` to #135 and `132c648` and `8f87d97` to #134, then approved and merged within minutes. Yunhong checked them only after the merge, on 12/7 and 12/8. That broke a Sprint 1 change: "A commit that lands after a review gets a second look before merge." Two later cases went better. Yunhong checked `8e6eab4` on #139 before the merge. On #138 I left suggestions, and Yunhong applied them in her own commit (`8b18d85`).
- **My E2E setup printed a Clerk token in public CI logs.** When a test ended with a Clerk request in flight, `@clerk/testing` logged the request's URL, which carries the E2E test instance's dev-browser token (`__clerk_db_jwt`). That happened in 22 of the 72 `E2E` runs from 12/6 to 12/8. I didn't catch it. Yunhong found it and fixed it in #144 (merged 12/8). I deleted those 22 runs' logs on 12/8, and revoked the test user's sessions in the Clerk test application the same night.
- **My own deliverables came last.** As of 12/8 22:00, none of these is on a branch or a PR yet: my reflection, my blog sections, the video, and the eight session exports that were due 12/7. The plan put the exports on 12/7 and the reflection and blog draft on 12/8. I'll finish all of them on 12/9, before the deadline.
- **I haven't used Yunhong's `/clear-review` skill yet.** The plan asks each of us to use the other's skill once. I'll run it on one of my PRs on 12/9.

## What we would change

**Ziqi's proposals** (for Yunhong to accept or change):

1. On day 1, branch protection (1 approval, plus `CI` and `E2E`) goes on before any other work, and the first standup says whether it's on.
2. A reviewer leaves suggestions and doesn't push fixes to the author's branch. On #138 that worked: Yunhong committed them. When a reviewer's commit is unavoidable (like the merge `8e6eab4`), the author checks it before the merge.
3. Personal deliverables (reflection, blog sections, session exports) get dated slots inside the sprint, and every standup's Done says which ones are in. "Export on the day of the PR" was already in both plans, and it slipped both times.

**Yunhong:**

- On Ziqi's proposals: agrees with 1 (branch protection at the beginning of the sprint) and 3 (explicit deadlines for individual deliverables). Disagrees with 2 (reviewers don't push changes to the author's branch); that one is not a shared decision.
- In the next sprint, I would require more detailed testing plans for each module before implementation, including expected behavior, edge cases, failure scenarios, and explicit acceptance criteria.

## Links

- Planning: [planning.md](planning.md)
- Standups: #126
- Issues: #125, #65, #64, #45
- PRs: #127, #130, #133, #134, #135, #136, #137, #138, #139, #140, #141, #142, #143, #144, #145
