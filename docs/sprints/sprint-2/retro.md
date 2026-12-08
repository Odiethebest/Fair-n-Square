# Sprint 2 retrospective

> **Draft (2026-12-08, 12:15 PST).** Claude Code drafted the facts below from GitHub and git in Yunhong's session. Every `[Yunhong: …]`, `[Ziqi: …]`, and `[Both: …]` part is for us to write in our own words. Rows marked _(update tonight)_ change after the 20:00 freeze and the video. **Dating:** #125 says this retro is "written by both of us on 2026-12-09". Yunhong proposes writing it on 12/8 instead, because Yunhong has classes all day on 12/9. That needs Ziqi's agreement first (see "Retro date").

- **Dates:** Monday 2026-12-07 to Wednesday 2026-12-09
- **Written:** 2026-12-08 _(if Ziqi agrees; see "Retro date")_ by Ziqi and Yunhong. Claude Code drafted the facts from GitHub and git (as of 12/8, 12:15 PST); each of us wrote or checked our own parts.
- **Planning:** [planning.md](planning.md) · **Standups:** #126 · **Milestone:** Sprint 2
- Times are Pacific. GitHub shows UTC, so an evening merge there reads as the next day.

## Retro date

- #125's checklist: "`docs/sprints/sprint-2/retro.md`, written by both of us on 2026-12-09 … Each document is dated the day it is written."
- #37, How we work: "**Sprint docs:** … written on the day they are dated."
- Proposed change: write and date this retro on 12/8, because Yunhong has classes all day on 12/9. The sprint itself still runs through 12/9, and the 12/9 standups come after this retro. [Ziqi: agree or not, recorded on #125.]

## Sprint goal: did we meet it?

| Goal (planning.md)                                                                                                                        | Result so far                                                                                                                                                                                                                                                                                   |
| ----------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Deliverables out: blog published, 5–10 min video up, both reflections in `docs/reflections/`, Showcase submitted, README links (#65, #64) | Not yet. The blog draft is on `main` (#134, #136); unpublished. Yunhong's reflection is PR #138 (approved by Ziqi on `bafe89a`; an AI-use question under #65's rule is open). Ziqi's reflection, the video, the Showcase form, and the README links: not started as of 12:15 _(update tonight)_ |
| Production runs the whole main path at the 12/8 evening freeze                                                                            | All seven steps are merged and deployed (Deploy green on `main` at `6403465`). A signed-in walk-through on production is planned for the evening _(update tonight)_                                                                                                                             |
| Every PR merges with the partner's C.L.E.A.R. review, enforced by branch protection                                                       | Not met. See "PRs merged without a partner review". `main` reports `protected: true` on 12/8; the planned date was 12/7 morning                                                                                                                                                                 |
| Each of us posts a standup on 12/7, 12/8, and 12/9                                                                                        | Not met. Neither of us posted on 12/7. Ziqi posted 12/8 (10:53); Yunhong posted 12/8 (11:48)                                                                                                                                                                                                    |
| Yunhong leads the remaining code                                                                                                          | Yunhong wrote #128, #47, #44, #46, and #45 (see Backlog)                                                                                                                                                                                                                                        |

## Backlog at the end of the sprint

| Issue                                       | Owner   | Target                            | Result (12/8, 12:15)                                                                                                                                             |
| ------------------------------------------- | ------- | --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| #125 Sprint 2 planning and retro            | both    | 12/6, 12/9                        | Planning merged 12/6 (PR #127); this retro                                                                                                                       |
| #126 Sprint 2 standups                      | both    | 12/7–12/9                         | 12/7: none. 12/8: both. 12/9: _(update)_                                                                                                                         |
| #65 Blog, video, reflections, Showcase      | both    | 12/9                              | Open (see Sprint goal)                                                                                                                                           |
| #64 README: blog and video links            | Ziqi    | 12/9                              | Open; waits on #65's links                                                                                                                                       |
| #47 Team members edit their project details | Yunhong | 12/7                              | Merged 12/6 22:59 (PR #135) after one round of changes                                                                                                           |
| #44 Anomaly flags                           | Yunhong | 12/8, by noon                     | Merged 12/6 22:31 (PR #133)                                                                                                                                      |
| #46 Live progress board                     | Yunhong | 12/8, before the freeze           | Merged 12/8 00:45 (PR #137)                                                                                                                                      |
| #128 E2E: a team sees its results           | Yunhong | 12/8, before the freeze           | Merged 12/6 15:46 (PR #130)                                                                                                                                      |
| #45 Conflicts of interest                   | Yunhong | only if its questions are settled | PR #139 open: Ziqi accepted the five product decisions and requested one message change, fixed in `db318c6`; waiting for re-review. Demo cutoff 16:00 _(update)_ |

**Not planned, but done or opened:**

- PR #140 (draft, stacked on #139): the `authz_denied` follow-up Ziqi accepted in the #139 review. RED commit `2dd2e61`; GREEN waits on RED review.
- PR #141: the CLAUDE.md conflict routes and the `docs/reflections/` index row, from Ziqi's #139 and #138 nits.

## PRs merged without a partner review

A partner review means a review from the other person's account submitted before the merge. Source: each PR's reviews on GitHub, as of 12/8.

| PR                                           | Author  | Merged (PST) | Partner review before merge                                                     | After the merge                         |
| -------------------------------------------- | ------- | ------------ | ------------------------------------------------------------------------------- | --------------------------------------- |
| #119 Playwright and the organizer path (#61) | Ziqi    | 12/6 12:36   | none                                                                            | post-merge review planned 12/8          |
| #120 Clerk key check unit test (#61)         | Ziqi    | 12/6 13:31   | none; the review from Ziqi's own account says "Yunhong hasn't reviewed this PR" | —                                       |
| #121 Sprint 1 retro (#48)                    | Ziqi    | 12/6 14:21   | none                                                                            | —                                       |
| #123 Stryker (#66)                           | Ziqi    | 12/6 13:38   | none                                                                            | —                                       |
| #124 README drift (#64)                      | Ziqi    | 12/6 14:21   | none                                                                            | —                                       |
| #127 Sprint 2 planning (#125)                | Ziqi    | 12/6 15:21   | none                                                                            | Yunhong's post-merge review, 12/6 16:32 |
| #136 Yunhong's blog reflections (#65)        | Yunhong | 12/7 12:44   | none; merged by Yunhong                                                         | —                                       |

- The Sprint 2 planning carried over #108, #111, #116–#119, #121, #123, and #124 from Sprint 1. **It left out #120**, which Yunhong's #127 review flagged as a should-fix. **#127 itself** also merged before a partner review, against its own rule (`planning.md:16`, `:114`).
- Inside Sprint 2's dates (from 12/7), #136 is the one PR merged without a partner review.
- [Both: why this happened, and what we'd change.]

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

## Follow-ups from Yunhong's post-merge review of #127

Besides #120 (above), the review raised four points:

1. **nit:** `judgesPerTeam` can be set only when an event is created, so the demo walk-through must create the event with k = 2. `planning.md:90` should say "when creating the event".
2. **nit:** `planning.md:104` says each issue's Explore note "records the decision", but #44 and #47 had no Explore note yet at the time. It should say "will record".
3. **nit:** `planning.md:4` says "the same evening" and "merged that evening", but the commit was 14:52 and the merge 15:21 PST.
4. **question:** the plan's 14:30 snapshot says E2E passes, while the Sprint 1 retro says the job was red and the Clerk setup was due 12/7. Neither doc records that the setup was done early.

[Both: which of these we fix, and where.]

## Open product gap

- **A conflict that comes up after a judge has submitted can't be recorded,** and the score stays in the ranking. Ziqi accepted this for this release in the #139 review, on condition that it's listed as a follow-up: "an organizer action to void a conflicted submitted score". The judge's message now says so (`db318c6`). No issue or code exists for it yet.

## What went well

[Yunhong: …]

[Ziqi: …]

## What didn't go well

Facts to start from:

- Neither of us posted a 12/7 standup, so Sprint 2 reaches at most 2 standups each, short of the plan's 3. (Sprint 1 ended with Ziqi 3, Yunhong 2.)
- Branch protection, planned for 12/7 morning, came after Yunhong's unreviewed merge of #136 (12/7 12:44).
- Missing session exports:
  - Ziqi's for #43, #59, #61, #64, #66, #105, #109, and #110 aren't in `docs/sessions/` (due 12/7).
  - Yunhong's for #128, #47, #44, and the blog work aren't either. The raw sessions still exist locally and need `/export` by Yunhong.

[Yunhong: …]

[Ziqi: …]

## What we would change

[Both: …]

## Links

- Planning: [planning.md](planning.md)
- Standups: #126
- Issues: #125, #65, #64, #45
- PRs: #127, #130, #133, #134, #135, #136, #137, #138, #139, #140, #141
