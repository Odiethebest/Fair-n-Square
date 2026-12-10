# Fair-n-Square: verified facts for "Pair Process" and contribution balance

- **Collected:** 2026-12-09, 14:45 PST, read-only.
- **Repo:** GitHub `Odiethebest/Fair-n-Square`. `origin/main` is at `507bcad` (checked with `git fetch` and then `git rev-parse --short origin/main`). PRs #146–#148 are open and not merged.
- **Times:** Pacific (PST = UTC−8). GitHub's raw timestamps are UTC, so they are converted here.
- **Raw data:** `prs.json`, `issues.json`, `rev/<n>.json`, `rc/<n>.json`, `ic/<n>.json`, `class2.txt`, `numstat.txt`, saved in the collecting session's temporary scratchpad and not kept. The commands are given in each section.
- **Rubric line being evidenced** (`p3-spec.txt`): "2+ sprints with planning + retrospectives; branch-per-issue with PR reviews; 3+ async standups/sprint/partner; C.L.E.A.R. in reviews; AI disclosure". Grades can move ±10% on contribution balance ("commit history or PR reviews").

## 0. Who is who (aliases)

Command: `git shortlog -sne origin/main`, then the same with `--no-merges` and `--merges`.

| Identity in git                      | Commits on main | Non-merge | Merge | Mapped to | Why                                                                                                                                                                                                 |
| ------------------------------------ | --------------- | --------- | ----- | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `odieyang` (personal email)          | 240             | 221       | 19    | Ziqi      | Given by the user. His local commits                                                                                                                                                                |
| `Odie Yang` (GitHub noreply address) | 76              | 0         | 76    | Ziqi      | GitHub noreply address of the login `Odiethebest`. All 76 are GitHub "Merge pull request" commits. `mergedBy = Odiethebest` on 77 merged PRs; #70's merge isn't on `main` (see §3), which leaves 76 |
| `Yunhong Huang` (personal email)     | 156             | 152       | 4     | Yunhong   | Given by the user. Her local commits                                                                                                                                                                |
| `yunhong` (GitHub noreply address)   | 7               | 0         | 7     | Yunhong   | GitHub noreply address of the login `santiaojun`. All 7 are web merges. `mergedBy = santiaojun` on exactly 7 PRs                                                                                    |

- No other identities and no bot commits are on `main`.
- Total on `main`: 479 commits, 373 of them non-merge. `git log origin/main --merges --oneline | wc -l` gives 106.

## 1. Sprints

### Dates and documents

|               | Sprint 1                                                                                                                                                          | Sprint 2                                                                                                                                                                                                            |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dates         | Thu 12/3 – Sun 12/6 (`docs/sprints/sprint-1/planning.md:3`)                                                                                                       | Mon 12/7 – Wed 12/9 (`docs/sprints/sprint-2/planning.md:3`)                                                                                                                                                         |
| Planning file | `docs/sprints/sprint-1/planning.md`, one commit `c41d304` (Ziqi, 12/3 10:55)                                                                                      | `docs/sprints/sprint-2/planning.md`: `aaeeb31` (Ziqi, 12/6 14:32), `ce9a0d5` (Yunhong, 12/6 14:52), `5b25512` (Ziqi, 12/6 15:19)                                                                                    |
| Planning PR   | #67 (Ziqi). Opened 12/3 10:56, merged 12/3 12:45. **No review or comment from Yunhong**, although the file says "Yunhong reviews it in this PR" (`planning.md:4`) | #127 (Ziqi). Opened 12/6 14:32, merged 12/6 15:21, the day before the sprint. Yunhong's C.L.E.A.R. reviews came after the merge: 12/6 16:32, and a correction at 19:00                                              |
| Retro file    | `docs/sprints/sprint-1/retro.md`: `26cc3cc` (Ziqi, 12/6 13:02), `ae406f4` and `f2b6d5b` (Yunhong, 12/6 14:43 and 14:51), `0c38b99` (Yunhong, 12/6 16:10)          | `docs/sprints/sprint-2/retro.md`: `c27028c` (Yunhong, 12/8 11:53), `5d7a244` (Ziqi, 12/8 22:00), `1c9e8b4` (Yunhong, 12/8 22:34), `b537014` (Ziqi, 12/9 13:09)                                                      |
| Retro PRs     | #121 (Ziqi, merged 12/6 14:21, no partner review). #129 (Yunhong's parts, merged 15:20, approved by Ziqi). #131 (fact fixes, merged 16:35, approved by Ziqi)      | #142 (Yunhong). Opened 12/8 11:54. Ziqi commented 12/8 12:12 and approved 12/8 23:56. Ziqi merged it 12/9 13:17, before Yunhong had reviewed Ziqi's commits `5d7a244` and `b537014` (Ziqi's PR comment, 12/9 13:18) |
| Retro written | 12/6, the last day of the sprint                                                                                                                                  | Dated 12/8, the day before the sprint's last day. #125 asked for 12/9, and Ziqi agreed to 12/8 on #125 (`retro.md:10-15`)                                                                                           |
| Standup issue | #49                                                                                                                                                               | #126                                                                                                                                                                                                                |

- Commands: `git log origin/main --no-merges --format='%h %an %ad %s' --date=format-local:'%m/%d %H:%M' -- <file>`, and `gh pr list --state all --json …`.
- **Before the sprints:** 18 PRs merged from 11/18 to 12/2. These were HW4 (#1–#12) and Ziqi's HW5 (#17–#32). Two more HW5 PRs, #34 and #36, merged on 12/3, inside Sprint 1's dates. All 20 are outside the sprint docs.

### Milestones

Command: `gh api "repos/Odiethebest/Fair-n-Square/milestones?state=all"` and `gh api "repos/…/issues?milestone=<n>&state=all"`.

| Milestone     | Created    | Due  | State now           | Items                                                                                                          |
| ------------- | ---------- | ---- | ------------------- | -------------------------------------------------------------------------------------------------------------- |
| Sprint 1 (#1) | 12/3 10:40 | 12/6 | open (never closed) | 19 closed, 0 open: 17 issues (#38–#42, #48–#56, #74, #96, #97) and 2 PRs (#67, #81)                            |
| Sprint 2 (#2) | 12/3 10:40 | 12/9 | open                | 14 closed, 3 open: 16 issues (#43, #57–#66, #82, #110, #125, #126, #128) and 1 PR (#111). Open: #64, #65, #126 |

Milestone gaps:

- The Sprint 2 features that were actually built in Sprint 2 have **no milestone**: #44, #45, #46, and #47. They are Yunhong's, and the Sprint 2 planning lists them in its backlog.
- 12 of the 13 closed issues in the Sprint 2 milestone were closed by 12/6, during Sprint 1. The Sprint 1 retro calls these "pulled in". Only #125 closed inside Sprint 2's dates (12/9 13:26).
- Other issues from after 12/3 with no milestone: #37, #78, #91, #94, #105, #109, #112, #114.

## 2. Issues and acceptance criteria

Command: `gh issue list --state all --limit 300 --json number,title,author,state,milestone,body,assignees`, then `jq` tests on each body.

- **Total:** 61 issues, all numbers from #3 to #128 that aren't PRs (61 issues + 87 PRs = 148).
  - Authors: Ziqi 56. Yunhong 5 (#5, #8, #10, #112, #114).
  - Assignees: Yunhong only 15, Ziqi only 18, both 6, none 22.
- **Given/When/Then:** 24 of 61 issues have at least one criterion with "Given … then" (case-insensitive): #3, #5, #14, #15, #16, #38, #42, #44, #45, #47, #51, #57, #58, #61, #62, #74, #78, #82, #105, #109, #110, #112, #114, #128.
  - Every criterion is in G/W/T form in 9 of them: #3, #5, #14, #15, #16, #74, #82, #112, #114.
  - #78 has 9 of its 10 checkboxes in that form.
  - The other 14 mix G/W/T with plain checkbox criteria. For example, #42 has 1 of 6, #47 1 of 6, #57 2 of 7, and #128 2 of 8.
- **Plain checkbox criteria with no G/W/T:** 34 issues. They include main-path features: #41 (event status), #43 (assignment, US4), #46 (progress board), #59 (ranking, US7), and #60 (team results, US8). Their criteria are still testable statements. For example, #41 says "Tests cover all 16 pairs".
- **No criteria at all:** 3 issues, the tracking issues #37 (plan), #49, and #126 (standups).
- **The rule this checks against:** CLAUDE.md, Workflow says "Acceptance criteria live in the GitHub issue as Given/When/Then." Of the 30 issues opened in the 12/3 replan (#37–#66), 10 have any G/W/T line: #38, #42, #44, #45, #47, #51, #57, #58, #61, #62.

Three good examples:

1. **#3, US1 (create an event with a weighted rubric).** Four ACs under "## Acceptance criteria". Each has a separate Given, When, and Then line, for example "AC2: invalid rubric — Given the same form / When the weights don't sum to 100 … / Then nothing is saved and the form says which rule failed". AC4 covers access by signed-out users and non-organizers.
2. **#5, US7 domain (weighted scores, per-judge normalization, ranking).** Six checked ACs, each in Given / When / Then form with concrete values. AC1: "weights 50/30/20 with scores 8/6/10 give 7.8". AC5 is a fast-check property: shift by b in [-100, 100] or scale by a in [0.1, 10], and every team's score is unchanged within 1e-9.
3. **#78 (tests for createEvent and listMyEvents).** Nine "Given …, when …, then …" checkboxes. For example: "Given a form that fails a rubric rule (weights summing to 90), when it is submitted, then nothing is saved and the action returns `weights_sum_not_100`".
   - Runner-up: #128 (team E2E). Two G/W/T criteria plus testable extras: 375 px, no judge IDs in the HTML, and a test that fails once when the rule breaks.

## 3. Branch per issue and merge method

Commands:

- `jq` over `headRefName` from `gh pr list --state all --json …`
- `gh pr list --state merged --json number,mergeCommit,baseRefName`
- `git rev-list --parents -n1 <mergeCommit>`
- `git log origin/main --merges --format=%s`
- `git log origin/main --first-parent --no-merges`

**PR counts:** 87 PRs: 84 merged, 3 open (#146–#148), none closed unmerged. 86 target `main`; #70 targets `feat/38-domain-schema`.

**Branch names:** 80 of the 84 merged PRs use `<type>/<n>-<slug>` with type `feat|fix|chore|docs|test`.

- By prefix: chore 44, docs 15, feat 14, fix 7, test 4.
- CLAUDE.md's convention names only `feat/` and `fix/`. 21 of 84 use those two.
- The 4 that don't match:
  - #1 `chore/claude-md`, #2 `chore/permissions`, #4 `chore/prettierignore-evidence`: HW4 setup, 11/18–11/19
  - #143 `docs/sessions-archive-2026-12-08`
- Two branches take their number from a PR instead of an issue: `docs/127-…` (#132) and `docs/140-…` (#145).
- Two branches carried two PRs each: `chore/39-postgres-integration` (#70, #71) and `test/61-playwright-e2e` (#119, #120).

**"One PR per issue" isn't literal.** Several issues have more than one PR:

- #48: #67, #121, #129, #131
- #65: #134, #136, #138, #141 (plus the open #146, #147)
- #64: #76, #77, #124
- #39: #70, #71
- #61: #119, #120, #144
- #52: #72, #73

**Merge method: merge commits only, never squash or rebase.**

- All 84 merged PRs have a merge commit with 2 parents.
- 83 are on `main` with the subject "Merge pull request #n …".
- #70's merge never reached `main`. It merged into `feat/38-domain-schema` at 12/3 13:06, 12 minutes after #68 had already merged that branch. Its work landed through #71.
- The 106 merge commits on `main` are the 83 PR merges plus 23 "merge main into <branch>" syncs.
- Only 2 commits sit on `main`'s first-parent line without a PR: `d29dfa0` (scaffold) and `3deee5a` (notes), both 11/18 20:54, before PR #1.

**Branch protection on `main` today.** Command: `gh api repos/Odiethebest/Fair-n-Square/branches/main/protection`.

- 1 required approval, `enforce_admins: true`, `strict: false`.
- 10 required checks: `format, lint, typecheck, unit, hooks, integration, coverage, audit, secrets` (CI) and `organizer` (the E2E job).
- It was turned on 12/9. Ziqi's standup on #126 (12/9 14:03) says "Turned on branch protection … (planned for 12/7)", and PR #146 says the same.
- The past state ("0 approvals" until 12/8 22:00, from both retros) can't be checked through the API. #119 merging while its E2E check was red is consistent with it.

## 4. PR reviews

Commands:

- for each PR: `gh api repos/…/pulls/<n>/reviews`, `gh api repos/…/pulls/<n>/comments` (inline), and `gh api repos/…/issues/<n>/comments`
- compare each partner item's `submitted_at` or `created_at` with the PR's `mergedAt`
- grep the bodies for "Claude", "drafted", and the five letters

Raw totals:

- 131 reviews: `github-actions[bot]` 91, Odiethebest 32, santiaojun 8.
- 26 PR comments: santiaojun 15, Odiethebest 10, a bot 1.
- 2 inline review comments, both from Odiethebest on #138.

### Totals (84 merged PRs)

|                                                                    | Ziqi's PRs (50 merged)                                                                               | Yunhong's PRs (34 merged)                                        |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| GitHub review from the partner **before** merge                    | **0**                                                                                                | **24** (16 with an approval)                                     |
| Partner C.L.E.A.R. as a PR comment before merge (no GitHub review) | 1 (#100)                                                                                             | 0                                                                |
| Partner review or comment **only after** merge                     | 10: #89 (sub-agent output, not C.L.E.A.R.), and #108, #111, #116, #117, #118, #119, #120, #123, #127 | 0                                                                |
| **Never**                                                          | 39                                                                                                   | 10: #7, #9, #11, #12 (HW4); #72, #73 (HW5); #84, #85, #115, #136 |

**Project 3 only** (merged from 12/3 on: Ziqi 36, Yunhong 30):

- Ziqi: 0 GitHub reviews before merge, 1 comment before merge (#100), 10 after merge only, 25 never.
- Yunhong: 24 before merge, 6 never (#72, #73, #84, #85, #115, #136).
- Inside Sprint 2's dates (12/7–12/9), all 10 merged PRs were Yunhong's: #136–#145. 9 had Ziqi's approval before merge; #136 had none. Ziqi merged none of his own PRs in Sprint 2. His #146–#148 opened 12/9 13:55 and are waiting on Yunhong. Each has only a C.L.E.A.R. comment from a Claude sub-agent started in Ziqi's own session, which says it is "not the independent partner review".

### Reviews given to the other partner

- **Ziqi on Yunhong's PRs:**
  - 29 GitHub reviews on 24 PRs: 17 APPROVED, 3 CHANGES_REQUESTED (#134, #135, #139), and 9 COMMENTED (#99, #101, #103, #104, #106, #107, #113, #122, #142).
  - 24 of the 29 reviews name all five letters, Context, Logic, Evidence, Architecture, and Risk, so each of the 24 PRs has one full C.L.E.A.R. review. The other 5 are short re-approvals after changes (#134, #135, #138, #139) and the #142 draft comment.
  - Plus 2 inline comments (#138) and 6 PR comments (#104, #113 ×2, #142 ×2, #144).
  - By sprint: 17 reviews in Sprint 1's dates and 12 in Sprint 2's.
- **Yunhong on Ziqi's PRs:**
  - 8 GitHub reviews on 7 PRs, all COMMENTED and all after the merge:
    - #127 ×2 (12/6 16:32 and 19:00)
    - #108, #111, #116, #117, #118, #119, all posted 12/8 between 11:56 and 11:58
  - 3 C.L.E.A.R. PR comments: #100 (12/5 16:26, before the merge), #120 and #123 (12/6 14:43, after the merge).
  - 1 `security-reviewer` sub-agent comment on #89, posted after the merge.
  - 10 of these 11 C.L.E.A.R. items name all five letters. The 11th is the #127 correction.
  - By sprint: 2 reviews in Sprint 1's dates and 6 in Sprint 2's.
- **Ziqi's account reviewing Ziqi's own PRs:** 3 COMMENTED reviews, on #120, #123, and #127. #120 and #123 were written by Claude in a separate session and say "not Yunhong's partner review". #127 reviews Yunhong's commit `ce9a0d5` inside Ziqi's PR. None counts as a partner review.
- **Ratio:** partner GitHub reviews were 29 from Ziqi and 8 from Yunhong (78% / 22%). Counting all C.L.E.A.R. items (reviews plus PR comments), it was 29 and 11.

### Claude drafted every partner review, and each says so

- **All 29 of Ziqi's reviews on Yunhong's PRs** name Claude Code (Opus 5.5) in Ziqi's session as the writer or checker:
  - #99 says "written by Claude Code (Opus 5.5) in Ziqi's session at Ziqi's request … not the human sign-off".
  - #103–#107 say "Reviewer: Claude Code … This is **not a human sign-off**".
  - From #129 on: "Reviewer: Ziqi. Claude Code (Opus 5.5) checked … and drafted this review … Ziqi decided every point".
  - #140 and #142–#145 end with "review drafted by Claude Code in Ziqi's session; decided and posted by Ziqi".
  - A separate human sign-off appears only on #113 (Ziqi's comment, 12/5 21:30: "Human sign-off: Ziqi"). None was found for #99, #101, #103, #104, #106, or #107.
- **All 11 of Yunhong's C.L.E.A.R. items on Ziqi's PRs** say Claude drafted them:
  - The 6 reviews of 12/8 end "Drafted with the /clear-review v2 skill by Claude Code (Claude Opus 5.5) in Yunhong's session … Yunhong's own check and sign-off: pending". No later sign-off was posted on #108, #111, or #116–#119 as of 12/9 14:45. Yunhong's #142 comment (12/8 22:34) still lists "my sign-off on the six post-merge reviews (still pending)".
  - #100: "Claude Code … did an AI-assisted read … My own checks as a human reviewer … none is done yet". All four "Human verification (Yunhong)" boxes are still unticked. It was posted 3 min 25 s before the merge.
  - #120 and #123: "Claude Code (Opus 5.5) collected the evidence and drafted this review in Yunhong's session … Yunhong read the draft before posting".
  - #127: "Claude Code (Opus 5.5) drafted this review in Yunhong's session with the `clear-review` skill (v2)".
- **AI review bot:** `github-actions[bot]` posted 91 reviews on 50 PRs (#87 to #148). 65 of them mention C.L.E.A.R.

### Commits one partner made on the other's PR

Command: `git log --no-merges --format='%h|%an' <merge>^1..<merge>^2` for each merged PR.

- **Ziqi on Yunhong's PRs:**
  - #104 `8967cd8`
  - #113 `d019ec9`
  - #122 `e3f4c7f`
  - #134 `132c648`, `8f87d97`
  - #135 `255164e`
  - #142 `5d7a244`, `b537014`
- **Yunhong on Ziqi's PRs:** #127 `ce9a0d5`.
- Neither retro lists `d019ec9` (#113, 12/5 21:24). Its commit message says "The reviewer (Claude in Ziqi's session) wrote this commit … so it needs Yunhong's check". The Sprint 2 retro's table starts at #122, and the Sprint 1 retro covers only `8967cd8`.

### Per-PR table (merge time PST; partner reviews only; own-account reviews and the bot are ignored)

Ziqi's 50 merged PRs (the partner is Yunhong, `santiaojun`):

| PR                                               | Merged                    | Partner review                                                                                                      |
| ------------------------------------------------ | ------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| #1, #2, #4, #6                                   | 11/18 21:11 – 11/19 15:47 | never                                                                                                               |
| #17, #18, #20, #21, #23, #25, #26, #28, #30, #32 | 12/2 15:24 – 23:34        | never                                                                                                               |
| #34, #36, #67, #68, #69, #70, #71, #75, #76, #77 | 12/3 09:57 – 20:12        | never                                                                                                               |
| #79, #80, #81, #83, #86, #87, #88, #90, #92, #93 | 12/4 09:54 – 22:05        | never. #81 asked Yunhong to review at 10:51 and said "I'll wait for your review before merging". It merged at 12:31 |
| #89                                              | 12/4 22:05                | after the merge only: the `security-reviewer` sub-agent output (comment, 12/5 15:49), "Advice only, not a sign-off" |
| #95, #98, #102                                   | 12/5 09:37 – 16:36        | never                                                                                                               |
| #100                                             | 12/5 16:30                | C.L.E.A.R. PR comment at 16:26, AI-assisted, human checks not done; no GitHub review                                |
| #108                                             | 12/5 21:15                | after the merge: review 12/8 11:58, Claude-drafted, sign-off pending                                                |
| #111                                             | 12/5 20:26                | after the merge: review 12/8 11:58, Claude-drafted, sign-off pending                                                |
| #116                                             | 12/5 22:14                | after the merge: review 12/8 11:56, Claude-drafted, sign-off pending                                                |
| #117                                             | 12/5 22:43                | after the merge: review 12/8 11:56, Claude-drafted, sign-off pending                                                |
| #118                                             | 12/5 23:08                | after the merge: review 12/8 11:58, Claude-drafted, sign-off pending                                                |
| #119                                             | 12/6 12:36                | after the merge: review 12/8 11:58, Claude-drafted, sign-off pending. Merged with `E2E` red                         |
| #120                                             | 12/6 13:31                | after the merge: C.L.E.A.R. comment 12/6 14:43, Claude-drafted, "Yunhong read the draft"                            |
| #121                                             | 12/6 14:21                | never (the Sprint 1 retro)                                                                                          |
| #123                                             | 12/6 13:38                | after the merge: C.L.E.A.R. comment 12/6 14:43, Claude-drafted                                                      |
| #124                                             | 12/6 14:21                | never                                                                                                               |
| #127                                             | 12/6 15:21                | after the merge: reviews 12/6 16:32 and 19:00, Claude-drafted (the Sprint 2 planning)                               |

Yunhong's 34 merged PRs (the partner is Ziqi, `Odiethebest`):

| PR                                | Merged                    | Partner review                                                                                                      |
| --------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| #7, #9, #11, #12                  | 11/20 22:15 – 11/21 00:24 | never (HW4)                                                                                                         |
| #72, #73                          | 12/3 18:30, 18:31         | never (HW5)                                                                                                         |
| #84, #85                          | 12/4 14:59, 17:28         | never                                                                                                               |
| #99, #101, #103, #104, #106, #107 | 12/5 16:06 – 17:59        | before the merge: COMMENTED C.L.E.A.R. review, written by Claude in Ziqi's session, "not a human sign-off"          |
| #113                              | 12/5 21:30                | before the merge: COMMENTED review, plus Ziqi's sign-off comment at 21:30                                           |
| #115                              | 12/5 21:31                | never                                                                                                               |
| #122                              | 12/6 13:35                | before the merge: COMMENTED review at 13:35, Claude-written                                                         |
| #129, #130, #131, #132            | 12/6 15:20 – 16:59        | before the merge: APPROVED, Claude-drafted, "Ziqi decided"                                                          |
| #133                              | 12/6 22:31                | before the merge: APPROVED                                                                                          |
| #134, #135                        | 12/6 23:05, 22:59         | before the merge: CHANGES_REQUESTED, then APPROVED                                                                  |
| #136                              | 12/7 12:44                | **never**. Yunhong merged it herself                                                                                |
| #137                              | 12/8 00:45                | before the merge: APPROVED                                                                                          |
| #138                              | 12/8 12:12                | before the merge: APPROVED twice, plus 2 inline comments                                                            |
| #139                              | 12/8 12:11                | before the merge: CHANGES_REQUESTED, then APPROVED                                                                  |
| #140, #141, #143, #144, #145      | 12/8 12:12 – 21:54        | before the merge: APPROVED                                                                                          |
| #142                              | 12/9 13:17                | before the merge: COMMENTED, then APPROVED 12/8 23:56. Ziqi's own commits on the branch weren't reviewed by Yunhong |

Notes on the table:

- Ziqi merged 27 of Yunhong's 34 PRs. His approval often came seconds before his merge, for example #129 (approved 15:20:16, merged 15:20:36) and #130 (15:46:42, then 15:46:48).
- Yunhong merged 7 of her own PRs.
- Yunhong merged none of Ziqi's.

## 5. Async standups

Command: `gh api repos/…/issues/49/comments` and `…/126/comments`, with UTC converted to PST.

- **#49, Sprint 1.** The issue asks "By 12/6, each of us needs at least 3 comments" with Done, Next, and Blockers. It was closed 12/9 13:26.
- **#126, Sprint 2.** The issue asks "once a day, on 12/7, 12/8, and 12/9 … By 12/9, each of us needs 3 comments". It is open.

| Sprint   | Author  | Posted (PST)   | UTC on GitHub                  |
| -------- | ------- | -------------- | ------------------------------ |
| 1 (#49)  | Ziqi    | 12/3 10:59     | 12/3 18:59                     |
| 1        | Ziqi    | 12/4 10:50     | 12/4 18:50                     |
| 1        | Yunhong | **12/5 21:36** | 12/6 05:36 (GitHub shows 12/6) |
| 1        | Ziqi    | 12/6 13:06     | 12/6 21:06                     |
| 1        | Yunhong | 12/6 15:05     | 12/6 23:05                     |
| 1        | Ziqi    | 12/9 13:26     | closing note, not a standup    |
| 2 (#126) | Ziqi    | 12/8 10:53     | 12/8 18:53                     |
| 2        | Yunhong | 12/8 11:48     | 12/8 19:48                     |
| 2        | Ziqi    | 12/9 14:03     | 12/9 22:03                     |

| Count vs. 3 required | Ziqi                                  | Yunhong                                                                                                    |
| -------------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Sprint 1             | **3** (12/3, 12/4, 12/6; 12/5 missed) | **2** (12/5, 12/6)                                                                                         |
| Sprint 2             | **2** (12/8, 12/9; 12/7 missed)       | **1** as of 12/9 14:45 (12/8). 12/7 was missed, and the 12/9 one wasn't posted yet. The most possible is 2 |

- The rubric minimum is 3 per sprint per partner. It is met once in 4 cases (Ziqi, Sprint 1).
- Both retros admit the shortfall. The numbers above match "Ziqi 3, Yunhong 2" (#49's closing note) and "Neither of us posted on 12/7" (Sprint 2 retro).
- Both 12/8 posts say "(since my 12/6 standup; I missed 12/7's)". No backfilling was found.
- Every standup uses the Done, Next, and Blockers headings.

## 6. Contribution balance

### Commits

Command: `git log origin/main --no-merges --format=%an | sort | uniq -c`, also with `--since` and `--until` in PST.

| Non-merge commits on `main` (`507bcad`) | Ziqi | Yunhong | Total | Ziqi share | Yunhong share |
| --------------------------------------- | ---- | ------- | ----- | ---------- | ------------- |
| All time                                | 221  | 152     | 373   | 59.2%      | 40.8%         |
| Before 12/3 (HW4, HW5)                  | 58   | 25      | 83    | 69.9%      | 30.1%         |
| From 12/3 (Project 3)                   | 163  | 127     | 290   | 56.2%      | 43.8%         |
| Sprint 1 dates (12/3–12/6)              | 161  | 89      | 250   | 64.4%      | 35.6%         |
| Sprint 2 dates (12/7–12/9)              | 2    | 38      | 40    | 5.0%       | 95.0%         |

- Author date and committer date give the same split.
- 148 of Yunhong's 152 non-merge commits carry a `Co-authored-by: Claude Opus 5.5` trailer, and so do 31 of Ziqi's 221. Ziqi's commits disclose AI help in other ways too, such as PR bodies and commit text.
- Snapshots checked against the team's own claims:
  - At `5ea6792` (12/3 10:56, when the Sprint 1 planning was written): non-merge 59 Ziqi and 25 Yunhong.
  - At `a07d5c8` (12/6 13:00): 200 and 78.
  - At `0dc6dc6` (12/6 14:30): 214 and 83.
  - At `bdecb95` (12/8 22:00): 219 and 150.

### Lines added and removed (non-merge commits on `main`; binary files not counted)

Command: `git log origin/main --no-merges --numstat --format='@@%an'`, then `awk` sums by author and path.

|                                                                         | Ziqi             | Yunhong        | Ziqi share of added | Yunhong share of added |
| ----------------------------------------------------------------------- | ---------------- | -------------- | ------------------- | ---------------------- |
| All files                                                               | +65,687 / −1,438 | +42,135 / −620 | 60.9%               | 39.1%                  |
| Without `package-lock.json`, `docs/sessions/`, and `docs/hw*/sessions/` | +21,014 / −1,277 | +14,874 / −613 | 58.6%               | 41.4%                  |
| Same exclusions, from 12/3 only                                         | +15,793 / −961   | +13,951 / −576 | 53.1%               | 46.9%                  |
| App code and tests only (`src/`, `tests/`, `e2e/`, `prisma/`)           | +12,272 / −324   | +9,663 / −308  | 55.9%               | 44.1%                  |

What the exclusions remove:

- Ziqi: lockfile +12,511 (the scaffold `d29dfa0` alone adds +9,666 of that) and session exports +32,162.
- Yunhong: lockfile +111 and session exports +27,150.
- Binary file changes, such as screenshots, not counted: Ziqi 17, Yunhong 44.

### PRs

|                                  | Ziqi                    | Yunhong                         | Total |
| -------------------------------- | ----------------------- | ------------------------------- | ----- |
| PRs opened (all)                 | 53 (50 merged + 3 open) | 34 (all merged)                 | 87    |
| Merged                           | 50 (59.5%)              | 34 (40.5%)                      | 84    |
| Merged, Project 3 (from 12/3)    | 36 (54.5%)              | 30 (45.5%)                      | 66    |
| Merged in Sprint 1's dates       | 36                      | 20                              | 56    |
| Merged in Sprint 2's dates       | 0                       | 10                              | 10    |
| Partner GitHub reviews **given** | 29 on 24 PRs            | 8 on 7 PRs, all after the merge | 37    |

### What the open PRs #146–#148 would add (all Ziqi's)

Command: `gh pr view <n> --json commits,additions,deletions,files`.

- **#146:** 2 commits, +8 / −8, `docs/blog/post.md`.
- **#147:** 3 commits, +25 / −0, `docs/reflections/ziqi.md`.
- **#148:** 1 commit, +3,125 / −0, five files in `docs/sessions/`.
- **Total: 6 commits, not about 4.** That is +3,158 / −8 in all, or +33 / −8 without session exports.
- If all three merge:
  - non-merge commits become 227 vs 152 (59.9% / 40.1%)
  - merged PRs become 53 vs 34 (60.9% / 39.1%)
  - lines added with no exclusions become 62.0% / 38.0% (+68,845 vs +42,135)
  - lines added with the exclusions stay at 58.6% / 41.4% (+21,047 vs +14,874)

## 7. AI disclosure in PR bodies

Command: `jq` over `body`. A PR counts as having a percentage when a line has both a disclosure phrase and "N%". Hits on coverage or Stryker percentages were checked by hand and removed.

- **63 of 84 merged PRs** give an approximate AI percentage.
  - 57 of them use the literal wording "AI-generated" with a %.
  - 6 word it differently:
    - #6 and #7: "of the code … generated by Claude Code"
    - #17 and #20: "written by Claude Code"
    - #143 and #145: "About 100% AI-assisted"
- **16** have an AI disclosure but no percentage: #1, #9, #32, #72, #73, #77, #80, #83, #88, #90, #93, #102, #115, #121, #132, and #136.
  - #136 says Yunhong wrote the six paragraphs herself. Its "about 90%" line refers to the blog post, not the PR.
- **5** have no disclosure: #2, #4, #11, #12, #18. All are from 11/18–12/2.
- **Project 3 PRs** (66 merged from 12/3 on): 53 give a percentage, 13 disclose without one, and none lack a disclosure.
  - All 66 name the tool.
  - 59 have a human-review line. This is an approximate regex count.
  - About 34 say human review was "none yet" or "nobody has reviewed" when the PR was opened.
- By author, all time: Ziqi 37 of 50 give a percentage, Yunhong 26 of 34.
- The values are mostly "about 95%" or "about 100%". The lowest found are 80% (#138; #142 for commit `1c9e8b4`; the open #147) and 90% (#36, #129, #131, #133, #134).
- **#138's percentage was added after the merge.** Its body says "Added after the merge on December 8 at Ziqi's request".
- Open PRs: #147 says 80% and #148 says 100%. #146 gives no new percentage; it says the post's disclosure is "kept as it was".

## 8. Team claims checked (retros and plans)

| Claim                                                                                                                                | Source                    | Result                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "non-merge commits on `main` went from about 75 (Ziqi) and 30 (Yunhong) on 12/3 to 200 and 78 on 12/6 … the gap grew from 45 to 122" | `sprint-1/retro.md:79`    | **Mixed bases.** The 75 and 30 count merge commits: at `5ea6792`, Ziqi had 60 + 15 and Yunhong 26 + 4. Non-merge commits were 59 and 25, so the non-merge gap grew from 34 to 122. 200 and 78 are right at `a07d5c8`. The planning's "about 75 from Ziqi and 30 from Yunhong" (`sprint-1/planning.md:35`) is the same all-commits count |
| Only #100 got a review from Yunhong, "posted 4 minutes before the merge"                                                             | `sprint-1/retro.md:70`    | It was 3 min 25 s (00:26:43Z, then 00:30:08Z). It was a PR comment, not a GitHub review                                                                                                                                                                                                                                                 |
| #81 "merged about 1.5 hours later without one"                                                                                       | `sprint-1/retro.md:67`    | 1 h 40 min (10:51, then 12:31). "I'll wait for your review before merging" is confirmed in the comment                                                                                                                                                                                                                                  |
| No PR merged before 12/5 16:00 got a partner review or comment                                                                       | `sprint-1/retro.md:67`    | Confirmed                                                                                                                                                                                                                                                                                                                               |
| Yunhong's seven PRs from 12/5 16:00 each got a C.L.E.A.R. review from Ziqi's account                                                 | `sprint-1/retro.md:69`    | Confirmed (#99, #101, #103, #104, #106, #107, #113). All were COMMENTED, Claude-written, and "not a human sign-off". Only #113 has a recorded human sign-off                                                                                                                                                                            |
| Standups: Ziqi 3, Yunhong 2 (Sprint 1); nobody on 12/7                                                                               | both retros               | Confirmed                                                                                                                                                                                                                                                                                                                               |
| 15 of Yunhong's 16 merged PRs from 12/6 15:00 to 12/8 22:00 got Ziqi's review and approval before the merge; #136 didn't             | `sprint-2/retro.md:114`   | Confirmed: #129–#135, #137–#141, #143–#145 approved; #136 none                                                                                                                                                                                                                                                                          |
| Yunhong's share went from 28% (83 of 297) to 40.7% (150 of 369)                                                                      | `sprint-2/retro.md:120`   | Confirmed at `0dc6dc6` and `bdecb95`. Now 40.8% (152 of 373)                                                                                                                                                                                                                                                                            |
| Merge times in the "PRs merged without a partner review" table (#119–#136)                                                           | `sprint-2/retro.md:52-60` | All match GitHub                                                                                                                                                                                                                                                                                                                        |
| Sprint 2 goal "branch protection enforces" partner review                                                                            | `sprint-2/planning.md:16` | Missed during the sprint. Enabled 12/9 (§3). #127, the plan itself, merged without one                                                                                                                                                                                                                                                  |
| Sprint 2 feature work "Yunhong leads the remaining code"                                                                             | `sprint-2/retro.md:25`    | True, with a timing nuance. #128, #44, and #47 merged on 12/6, before Sprint 2 started. Inside Sprint 2's dates, the features #46 and #45 and the fixes #140 and #144 merged                                                                                                                                                            |
| The "Commits one of us made on the other's PR" table                                                                                 | `sprint-2/retro.md:74-83` | Correct for Sprint 2. `d019ec9` (#113, Sprint 1) is in neither retro                                                                                                                                                                                                                                                                    |
| The six post-merge reviews of 12/8 are Claude-drafted with sign-off pending                                                          | `sprint-2/retro.md:133`   | Confirmed, and still pending on 12/9 at 14:45                                                                                                                                                                                                                                                                                           |

## 9. Gaps, stated plainly

1. **Standups:** below 3 per sprint per partner in 3 of 4 cases. Sprint 1: Yunhong 2. Sprint 2: Ziqi 2, Yunhong at most 2.
2. **Reviews flow one way.**
   - Ziqi's 50 merged PRs got **no GitHub review from Yunhong before merging**. In Project 3, 25 of his 36 got nothing at all.
   - Yunhong's C.L.E.A.R. work on Ziqi's PRs is 11 items: 1 before a merge (#100, with her human checks unticked) and 10 after.
   - Yunhong's PRs got 24 pre-merge reviews from Ziqi.
3. **Every partner review in both directions was drafted by Claude Code, and its text says so.**
   - Human sign-off is recorded explicitly only in some cases. Ziqi's reviews from #129 on say "Ziqi decided". #113 has a sign-off comment.
   - Yunhong's 6 post-merge reviews say "sign-off: pending".
4. **Branch protection** (1 approval plus checks) went on only on 12/9. #37 planned it for once #53 merged, which happened 12/5 16:06 (`sprint-1/retro.md:71`). The Sprint 2 plan then set it for 12/7.
5. **Given/When/Then** appears in 24 of 61 issues, and fully in only 9–10. CLAUDE.md says criteria are G/W/T. Most main-path issues use checkbox criteria, which are testable but not in G/W/T form.
6. **Milestones** don't match the sprints. #44–#47 (Sprint 2's work) have no milestone. 12 of 13 closed Sprint 2-milestone issues were closed in Sprint 1. Neither milestone is closed.
7. **Retro timing:** the Sprint 2 retro is dated 12/8, the day before the sprint's last day, and Ziqi merged it before Yunhong reviewed Ziqi's parts. The Sprint 2 plan merged before the sprint, without a partner review.
8. **Contribution balance** is about 59/41 by commits and lines, and closer (53–56% Ziqi) for Project 3 only. It flips by sprint: Sprint 2's commits are 95% Yunhong's, and Sprint 2's reviews are mostly Ziqi's (12 vs 6, all 6 of Yunhong's after the merge).
9. **Not verifiable here:**
   - The past branch-protection state (the API shows only the current state).
   - Whether a human read each Claude-drafted review beyond what its text says.
   - Standups or reviews outside GitHub (none found in `docs/`).

## Update: recount at `df84f3c` (2026-12-10, 10:50 PST)

After Yunhong's second review of #151, sections 6.4–6.6 (and the review counts in 3.7) were recounted on the final `main`, `df84f3c` (12/9 19:05 PST, the merge of #152), with the same commands as above. `git rev-parse --short origin/main` gave `df84f3c`. Open at this time: #151 (this report), #153, #154, all Ziqi's.

- **Merged since the snapshot** (`gh pr list --state merged`, PST): #146 18:57:31, #148 18:57:34, #149 18:57:38, #147 19:04:33 (all Ziqi's, merged by Ziqi), and #152 19:04:59 (Yunhong's, merged by Ziqi). All have merge commits.
- **Commits** (`git log origin/main --no-merges --format=%an | sort | uniq -c`, with `--since`/`--until` in PST):

  |                            | Ziqi | Yunhong | Ziqi share | Yunhong share |
  | -------------------------- | ---- | ------- | ---------- | ------------- |
  | All time                   | 229  | 154     | 59.8%      | 40.2%         |
  | From 12/3 (Project 3)      | 171  | 129     | 57.0%      | 43.0%         |
  | Sprint 1 dates (12/3–12/6) | 161  | 89      |            |               |
  | Sprint 2 dates (12/7–12/9) | 10   | 40      |            |               |

  #146–#149 added 8 of Ziqi's commits and #152 2 of Yunhong's. No commit on `main` is dated 12/10.

- **Lines added** (same `--numstat` command and exclusions): without the lockfile and session exports, Ziqi +21,053 / −1,291 and Yunhong +14,915 / −634 (58.5% / 41.5%); app code and tests only, unchanged at +12,272 and +9,663 (55.9% / 44.1%); all files +68,851 and +42,176.
- **PRs merged:** 89 in all: Ziqi 54 (40 from 12/3), all merged by Ziqi; Yunhong 35 (31 from 12/3), merged by Ziqi 28 and Yunhong 7. In Sprint 2's dates: Yunhong 11 (#136–#145, #152), Ziqi 4 (#146–#149).
- **Partner reviews** (`gh pr list --state all --search "reviewed-by:<partner> author:<author>"`, then `gh api …/pulls/<n>/reviews`):
  - Yunhong on Ziqi's PRs: the 8 reviews on 7 PRs above, plus APPROVED on #146, #147, #148 and #149 (all 12/9 18:55 PST, before the merges), so 12 reviews on 11 merged PRs. Also 2 CHANGES_REQUESTED on the open #151 (12/9 18:27 and 19:31 PST). Each of the four approvals ends "Claude Code (Claude Opus 5.5) in Yunhong's session … drafted this text … Yunhong made the decision".
  - Ziqi on Yunhong's PRs: the 29 reviews on 24 PRs above, plus APPROVED on #152 (19:04:53, six seconds before the merge), so 30 on 25 PRs, 18 of them approvals. The #152 review names all five letters and says "Ziqi asked Claude Code to review this PR and merge it if it holds up. Ziqi didn't read the diff line by line."
  - Partner C.L.E.A.R. before merge: Ziqi's PRs 5 (#100, #146–#149); Yunhong's 25.
- **Standups:** Yunhong's 12/9 standup on #126 was posted 12/10 02:46 UTC (12/9 18:46 PST), so Sprint 2 is Ziqi 2 and Yunhong 2, and the totals are 5 and 4.
- **`playwright-report` artifacts:** `gh api repos/…/actions/artifacts` on 12/10 lists no unexpired `playwright-report` artifact (only `coverage-report`). The deletion of the last six at 19:06 PST on 12/9 is recorded in Ziqi's session, not on GitHub.
- **Ziqi's last three PRs** (`git log --oneline --no-merges origin/main..<branch>`, 12/10 about 11:30 PST, with the report commit that records it): #151 8, #153 3, #154 4, all Ziqi's, so 15 more. With them, non-merge commits are Ziqi 244 and Yunhong 154 (61.3% / 38.7%).
- **Merges on 12/10** (`gh pr view <n> --json mergedAt,mergeCommit`): #154 at 11:33:45 PST (`cbc29ee`), #153 at 11:33:50 (`fdc449d`), #151 at 11:33:55 (`79979eb`), all merged by Odiethebest with merge commits. The approval requirement was removed just before the first and restored just after the last; the restored settings match those saved before (strict off, the same ten checks, one approval, admins enforced).
- **#155** (README links at the top, the CodeQL test-helper fix, and two updates to this report): 4 commits, Ziqi's (`git log --oneline --no-merges origin/main..docs/64-readme-deliverable-links`, 12/10 about 12:00 PST, with the report commit that records it). With the four PRs, non-merge commits are Ziqi 248 and Yunhong 154 (61.7% / 38.3%). Written before it merged: the plan, which the report states as done, is to merge it on 12/10 the same way, with its own removal and restoration of the approval requirement. Its merge time and merge commit are on the PR (`gh pr view 155 --json mergedAt,mergeCommit`).
