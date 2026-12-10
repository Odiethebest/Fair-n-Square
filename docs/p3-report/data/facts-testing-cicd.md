# Facts for "Testing & TDD" and "CI/CD & Production"

Collected 2026-12-09 (PST) from the local checkout of `Odiethebest/Fair-n-Square` on `main` at `507bcad` (= `origin/main`, merge of PR #142, committed 2026-12-09 13:17 PST), plus `gh` and `gh api` GET calls. All times are PST unless marked UTC. Commit times are author dates; committer dates are identical on every TDD commit. Run URLs have the form `https://github.com/Odiethebest/Fair-n-Square/actions/runs/<id>`.

Who is who: git author `odieyang` / `Odie Yang` and GitHub `Odiethebest` = Ziqi; git author `Yunhong Huang` / `yunhong` and GitHub `santiaojun` = Yunhong (PR #144's body says "in Yunhong's session"; PR #7 author is `santiaojun`).

---

## 1. TDD: RED / GREEN / REFACTOR commits on `main`

Command: `git log main --format='%h|%ad|%s' --date=format-local:'%Y-%m-%d %H:%M' -E --grep='\[(RED|GREEN|REFACTOR)\]' --reverse`.

- Tags in commit **subjects**: 53 `[RED]`, 50 `[GREEN]`, 3 `[REFACTOR]` (`git log main --format=%s | grep -c '\[RED\]'` and so on).
- Issues with at least one `[RED]` and one `[GREEN]` subject: **18** (#5, #15, #16, #40, #41, #42, #43, #44, #45, #46, #47, #57, #59, #60, #61, #78, #82, #109). Of these, 12 are `src/domain` or authorization features, where CLAUDE.md requires strict TDD (#5, #16, #41, #42, #43, #44, #45, #46, #47, #57, #59, #60). The other six are security headers (#15, #82), a UI helper (#78), the demo seed (#40), the DB adapter and E2E workflow test (#61), and the deploy workflow test (#109).
- The `--grep` also matches 5 commits that only mention a tag in the body: `16f6187` (#24 skill), `130cc6c` (#97 settings), `0c38b99` (#48 retro), `62fcc9e` (#62 E2E spec), and `9082aa4` (#128 E2E spec). They are not TDD pairs and aren't counted.
- RED commits add tests plus a **stub** of the code under test, so the run fails on assertions and not on imports. For example, `25ec943` adds `src/domain/scoring.ts` with `weightedScore` returning `0` (`git show 25ec943 -- src/domain/scoring.ts`). The non-test files in RED commits are all stubs like this, except the three body-only matches above.

### Pairs by feature (gap = last RED of the step → its GREEN)

| Issue (PR, author)                                  | RED → GREEN (gap)                                                                                                                                                                                                                                                                          | Does the RED body say it failed on assertions?                                                                                                                                                                                    |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| #5 scoring (PR #7, Yunhong)                         | AC1 `25ec943` 11/19 13:52 → `d0cf13e` 20:49 (6 h 57 min); AC2 `4abdf61` 22:42 → `3f7daaa` 22:50 (8 min); AC3 `abbf881` 22:57 → `9bc1b0a` 23:01 (5 min); AC4 `4a467ec` 23:29 → `887f1ef` 23:39 (10 min); **REFACTOR `4c60c19` 23:50**; AC6 `c7dc640` 11/20 12:55 → `3b31a2f` 13:16 (22 min) | **No.** The bodies hold only `Co-Authored-By`. The re-run (§1.2) shows AC1 failing on AssertionError.                                                                                                                             |
| #15 CSP headers (PR #21, Ziqi)                      | `5acf852` 12/2 19:58 → `3157da5` 19:59 (60 s); `7b6dfa1` 19:59 → `d51386d` 20:01 (1 min 49 s); `eb70e60` 20:02 → `820c077` 20:42 (40 min)                                                                                                                                                  | **No** (empty bodies)                                                                                                                                                                                                             |
| #16 events list (PR #26, Ziqi)                      | `51e5c59` 12/2 22:10 → `c62360f` 22:13 (3 min); `fa43e9f` 22:16 → `9314e2f` 22:19 (2 min)                                                                                                                                                                                                  | **No** (empty bodies)                                                                                                                                                                                                             |
| #78 criterion rows (PR #79, Ziqi)                   | REFACTOR `6b12a49` 12/4 09:48 (before the RED); `368386b` 09:50:09 → `d433ac2` 09:50:30 (21 s)                                                                                                                                                                                             | Yes: "Two new tests fail on their assertions", including a fast-check counterexample                                                                                                                                              |
| #40 demo seed (PR #81, Ziqi)                        | `6618db8` 12/4 10:29 → `caca57c` 10:35 (5 min)                                                                                                                                                                                                                                             | Yes: "All 7 tests … fail on assertions"                                                                                                                                                                                           |
| #82 Clerk Protect CSP (PR #84, Yunhong)             | `02a2c85` 12:48:20 → `640635f` 12:48:29 (**9 s**); `1a27aff` 12:48:40 → `ba63ae2` 12:48:42 (**2 s**)                                                                                                                                                                                       | Yes: "3 tests fail on assertions" / "4 tests fail on assertions"                                                                                                                                                                  |
| #41 event status (PR #89, Ziqi)                     | `fba1d5e` 12/4 20:44:47 → `9bc4d0a` 20:45:38 (51 s); `c0bb054` 20:46:03 → `dc286b6` 20:46:40 (37 s); `5895197` 20:47:46 → `8931f5f` 20:49:35 (1 min 49 s)                                                                                                                                  | Yes: 19 failed (AssertionError each); "1 failed \| 25 passed"; 13 failed, each an AssertionError                                                                                                                                  |
| #42 invites (PR #100, Ziqi)                         | `994897f` 12/5 10:06 + `2aa99c5` 10:27 → `749ec7e` 10:44 (17 min); `d0a6634` 14:32 → `5c81cfc` 14:44 (12 min); `ebad9c6` 14:48 → `73d31a4` 15:02 (14 min); `91ae835` 15:37 → `7eacb31` 15:40 (2 min); `58a3508` 15:42 → `74a9a18` 15:45 (2 min)                                            | Yes: AssertionError each (7, 6, 24, 11, 36, and 29 failed)                                                                                                                                                                        |
| #57 judge scoring (PR #104, Yunhong)                | `aaac55b` 12/5 16:41:38 → `844ab5a` 16:42:06 (28 s); `bb659bd` 16:45 + `9d3f440` 16:46:40 → `ba1df3d` 16:47:41 (61 s); `d981302` 16:55 → `d418491` 17:02 (7 min)                                                                                                                           | Yes: "12 failed on assertions, 3 passed"; "41 failed on assertions"; the race test "fails today with 'finished' instead of 'waiting'". `aaac55b` adds: "No human RED review: the session runs autonomously at Yunhong's request." |
| #60 team results (PR #106, Yunhong)                 | `8586f9d` 17:05:31 → `a66c163` 17:06:33 (62 s); `6e08531` 17:07:48 → `b52a227` 17:08:52 (64 s)                                                                                                                                                                                             | Yes: "13 of 23 fail on assertions"; "All 13 fail on assertions"                                                                                                                                                                   |
| #43 judge assignment (PR #116, Ziqi)                | `4950888` 21:46:24 → `b61f10b` 21:46:39 (**15 s**); `af0d593` → `ba0364b` (**11 s**); `9fdee89` → `c89e34b` (51 s); `4921b90` + `be43c50` 21:50:39 → `ced6bd4` 21:50:51 (**12 s**); `b23801b` → `d4cf6d4` (**8 s**); `2daf07f` → `f0ba2d9` (61 s)                                          | Yes: AssertionError each (5, 2, 5, 7, 7, 2, 25 failed). PR #116 body: "there were no human checkpoints between RED and GREEN"                                                                                                     |
| #59 results (PR #117, Ziqi)                         | `5dd47e7` 22:27:44 → `fac4fd2` 22:28:04 (20 s); `5b33fc7` → `7d2949e` (22 s); `9c89daf` → `95b2360` (30 s)                                                                                                                                                                                 | Yes: AssertionError each (5, 5, 12 failed)                                                                                                                                                                                        |
| #109 deploy token scope (PR #118, Ziqi)             | `ad6489a` 22:52:52 → `136cb14` 22:53:37 (45 s); `bebdbb7` 23:00:35 → `277c18a` 23:00:59 (24 s)                                                                                                                                                                                             | Yes: "Failing on assertions … (4 of 6)"; "(2)". These are workflow tests (`node:test`), not app code                                                                                                                              |
| #61 E2E infrastructure (PR #119, Ziqi)              | `51b1c6e` 12/6 10:53 → `32815e9` 10:55 (2 min); `070594e` 11:02 → `1ac4203` 11:03 (50 s)                                                                                                                                                                                                   | Yes: "7 of 8 tests fail on assertions"; "All 8 fail on assertions"                                                                                                                                                                |
| #44 anomaly flags (PR #133, Yunhong)                | `96feda5` 12/6 15:27, `543a530` 16:12, `f72ef29` 16:14 → `b8f8e47` 16:34 (20 min after the last RED)                                                                                                                                                                                       | **The first RED failed on an import.** `543a530` says "96feda5 failed on a missing-module import, not on assertions", then adds a stub: "10 of 24 tests fail on assertions". `f72ef29` adds the floating-point 2.7 boundary test  |
| #47 team details (PR #135, Yunhong)                 | `07fa8e7` 15:20, `997bb1d` 19:00 → `c9dd908` 20:53 (1 h 53 min), then `515d766` 20:54 and `2711e4b` 20:57                                                                                                                                                                                  | **The first RED failed on missing modules.** `997bb1d` says so and adds stubs: "Tests 31 failed \| 3 passed (34), AssertionError each"                                                                                            |
| #46 progress board (PR #137, Yunhong)               | REFACTOR `779dfd3` 12/7 12:28 (before the RED); `16f9584` 12:32 → `ddb8fa9` 12:45 (13 min), then `17d5481` 12:46; `5f12cd3` 13:50 → `a541a03` 13:51 (63 s)                                                                                                                                 | Yes: "9 of 10 fail on assertions"; integration "9 of 9 fail on assertions"; "fails on its assertion"                                                                                                                              |
| #45 conflicts (PR #139, Yunhong)                    | `d63c5d0` 12/7 14:39 → `5b11fd8` 14:45 (6 min), then `8618bb2` 14:46 and `96a17f9` 14:48                                                                                                                                                                                                   | Yes: "Unit: 17 of 22 failed on assertions … Integration: 77 of 79 failed on assertions"                                                                                                                                           |
| #45 follow-up, authz denial logs (PR #140, Yunhong) | `2dd2e61` 12/8 11:47 + `e92e9dd` 14:55 → `1ae4ee9` 15:56 (about 1 h). The GREEN subject has **no `[GREEN]` tag**; its body says "GREEN for e92e9dd"                                                                                                                                        | Yes: "11 failed … AssertionError: expected [] to deeply equal [ { msg: 'authz_denied', … } ]"                                                                                                                                     |

### 1.1 Weaker than the rubric, stated plainly

- **Gaps of seconds.** In #43, #59, #82, #109, and part of #41, the GREEN commit lands 2 to 60 seconds after its RED. Commit times alone can't show that the implementation was written after the test. What the history does show: the RED commit's tree has the tests plus a stub, and the RED body records a failing run. The #43, #57, and #59 sessions ran without a human stop between RED and GREEN (PR #116 body; `aaac55b` body), although `docs/claude/testing-strategy.md` says "Then stop for review."
- **Unrecorded runs.** The RED bodies for #5, #15, and #16 don't record a failing run. Only #5 AC1 was re-run later (§1.2).
- **Import failures.** Two first REDs failed on imports (#44 `96feda5`, #47 `07fa8e7`). Both were fixed with stub commits before GREEN, and the stub commits say so.
- **Few REFACTOR commits.** There are only 3 `[REFACTOR]` commits: `4c60c19` (#5), `6b12a49` (#78), and `779dfd3` (#46). Only `4c60c19` follows a GREEN. The other two are preparatory refactors made before their feature's RED, so a full RED → GREEN → REFACTOR sequence is visible only for #5. `docs/p3-evidence/README.md:39` lists only the first two, because `779dfd3` came later (12/7).
- **E2E specs aren't TDD-tagged.** The E2E specs (#62 `62fcc9e`, #128 `9082aa4`) and the #144 log-masking fix aren't tagged. PR #144 says "Not strict TDD with a RED stop: this is test support". For #62 and #128, can-fail checks were done instead (`testing-strategy.md`: "each was shown to fail when its rule breaks").

### 1.2 `docs/p3-evidence/README.md` §2, the RED → GREEN re-run table (lines 25–39)

Yunhong ran `docs/p3-evidence/scripts/tdd-rerun.sh` on 2026-12-05. It checked out each commit in a temporary worktree and ran the test file the RED commit added.

| Feature (as labelled in the file)          | RED       | Result at RED                                        | GREEN     | Result at GREEN |
| ------------------------------------------ | --------- | ---------------------------------------------------- | --------- | --------------- |
| #5 scoring ("Ziqi")                        | `25ec943` | 4 failed (4), AssertionError, 0 syntax/import errors | `d0cf13e` | 4 passed        |
| #41 status transitions (Ziqi)              | `fba1d5e` | 19 failed, 3 passed (22), AssertionError             | `9bc4d0a` | 22 passed       |
| #42 invite expiry (Ziqi)                   | `2aa99c5` | 6 failed, 2 passed (8), AssertionError               | `749ec7e` | 8 passed        |
| #57 locking and score validation (Yunhong) | `aaac55b` | 12 failed, 3 passed (15), AssertionError             | `844ab5a` | 15 passed       |
| #60 team results visibility (Yunhong)      | `8586f9d` | 13 failed, 10 passed (23), AssertionError            | `a66c163` | 23 passed       |

**Discrepancy:** the table labels #5 as Ziqi's (README.md:31), but `25ec943`…`3b31a2f` are authored by "Yunhong Huang", and PR #7 was opened and merged by `santiaojun` (`gh pr view 7`). Fix the label before citing it.

---

## 2. Test pyramid

| Layer                                         | Files                                                                                                                                                       | Tests                                    | Source                                                                                                                                                                                                    |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit (Vitest, `node` env)                     | 27: 14 in `src/domain`, 7 in `src/server` (db-adapter, invite-token, 5 form parsers), 1 in `src/lib`, 3 in `src/app` (pure helpers), and 2 in `e2e/support` | **477 passed (477)**                     | Local `npm test` on 12/9 at 14:43 PST: "Test Files 27 passed (27) / Tests 477 passed (477)". CI `unit` job 148673624852 (run 48407483172, `507bcad`): same 27/477                                         |
| Integration (Vitest against real Postgres 17) | 17 `*.test.ts` in `tests/integration/`. 3 of them test the harness (`factories`, `harness`, `test-schema`)                                                  | **342 passed (342)** in CI               | CI `integration` job 148673624219, run 48407483172: "Test Files 17 passed (17) / Tests 342 passed (342)", 22.62 s. Counting literal `it(`/`test(` lines gives 190; the rest come from `it.each` and loops |
| Unit + integration together                   | 44                                                                                                                                                          | 819 passed                               | CI `coverage` job 148673624824                                                                                                                                                                            |
| E2E (Playwright, Chromium, production build)  | 3 specs: `e2e/organizer-release.spec.ts`, `e2e/judge-score-mobile.spec.ts`, `e2e/team-results-mobile.spec.ts`                                               | **4 tests, 4 passed (26.7 s)**           | E2E run 48407482775, job `organizer` 148673623038, on `main` `507bcad`, 12/9 13:17–13:19 PST                                                                                                              |
| Hooks and workflow tests (`node:test`)        | 7: 3 hook tests, 1 agent test, and `.github/tests/{ai-review,deploy,e2e}.test.mjs`                                                                          | **91 tests, 89 pass, 0 fail, 2 skipped** | Local `npm run test:hooks` and CI `hooks` job 148673624771 (identical). The 2 skips are "Windows-only path spellings"                                                                                     |

E2E details:

- `organizer-release.spec.ts:36`: an organizer releases a CLOSED event and sees the normalized ranking. The data is chosen so that sorting by raw mean would give a different order (`e2e/support/release-day.ts:19-21`).
- `judge-score-mobile.spec.ts:70`: a judge on a 375 px viewport scores an assigned team, and the list goes from "0 of 2 submitted" to "1 of 2 submitted" (lines 89 and 113). The spec also checks that the page doesn't scroll sideways (`scrollWidth`, line 64).
- `team-results-mobile.spec.ts:75,123`: a team member on a 375 px viewport sees the results after release, and only their own team's details before release.
- `playwright.config.ts`: `retries: process.env.CI ? 1 : 0` (line 45), `workers: 1` (47), and `trace: "off"`, `video: "off"` (54–55). The web server runs `npm run build && npm run start` on its own port (67).
- Limits: Chromium only; the single CI job is named `organizer` but runs all 4 tests.

**Tests that check behavior and edge cases** (examples with sources):

- All 16 status-transition pairs (`fba1d5e` body).
- The exact 30% outlier boundary, reached through a floating-point mean (2.7 computed as 2.6999999999999993; `f72ef29`).
- Race tests: a score submission during an in-progress close (`d981302` → event-row lock `d418491`), and a save racing a close (`997bb1d`).
- Per-role rejection blocks. For example, `tests/integration/results.test.ts:216-262` rejects a judge, a team member before and after release, a non-member, an organizer of another event, a malformed ID, and a signed-out caller. 13 of the 17 integration files contain "another event"/"other event" tests (`grep -rln`).

### fast-check property tests (21 properties, 10 files; `grep -rn -E 'fc\.(assert|property)' src`)

| File:line                                      | Property                                                                                                             |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `src/domain/scoring.test.ts:217`               | Adding b ∈ [-100, 100] to one judge's scores leaves every team score unchanged (normalization invariant)             |
| `src/domain/scoring.test.ts:232`               | Scaling one judge's scores by a ∈ [0.1, 10] leaves every team score unchanged                                        |
| `src/domain/assignment.test.ts:194`            | Succeeds exactly when every team has k eligible judges, then gives each team k distinct, unconflicted judges         |
| `src/domain/assignment.test.ts:271`            | With no conflicts, max load − min load ≤ 1                                                                           |
| `src/domain/assignment.test.ts:301`            | Same input and seed give the same result                                                                             |
| `src/domain/assignment.test.ts:309`            | The order of judges, teams, and conflicts doesn't change the result                                                  |
| `src/domain/assignment.test.ts:522`            | Re-running with the first run's pairs adds nothing                                                                   |
| `src/domain/assignment.test.ts:533`            | After teams are added, a re-run gives k judges to each new team only, or names the new teams when judges are too few |
| `src/domain/assignment.test.ts:578`            | After a judge is removed, a re-run fills only that judge's teams and keeps every other pair                          |
| `src/domain/event-ranking.test.ts:263`         | Every team listed once with its counts; exactly the teams with a submission are ranked                               |
| `src/domain/event-ranking.test.ts:284`         | Ranked rows first, starting at 1, ranks never go down and never pass the number of ranked teams                      |
| `src/domain/event-ranking.test.ts:308`         | Each team's score equals its normalized score from `teamScores`                                                      |
| `src/domain/anomaly.test.ts:274`               | No outlier on a team with fewer than 3 judges                                                                        |
| `src/domain/anomaly.test.ts:292`               | Shifting every score and the scale by the same amount gives the same flags                                           |
| `src/domain/event-list.test.ts:126`            | Every event listed once, newest first, with its distinct roles in order                                              |
| `src/domain/event-list.test.ts:182`            | The user can manage exactly the events where they are an organizer                                                   |
| `src/domain/team-results.test.ts:200`          | Team results never include a judge ID, for any event                                                                 |
| `src/domain/progress.test.ts:272`              | Every assignment of a known judge counted once per team and once per judge                                           |
| `src/domain/judging.test.ts:191`               | Any integer within the scale is accepted for every criterion                                                         |
| `src/domain/rubric.test.ts:338`                | Any 1–10 unique names with positive integer weights summing to 100 are accepted, keeping order                       |
| `src/app/events/new/criterion-rows.test.ts:45` | A new row's key never matches a row on screen or a submitted row                                                     |

Two properties found real bugs:

- #43: "fast-check found the counterexample against the GREEN code", and the test was fixed in its own RED `be43c50` (PR #116 body).
- #78: the RED body shows counterexample `[[11], [12]]` (`368386b`).

---

## 3. Coverage

- **Latest on `main`:** CI run [48407483172](https://github.com/Odiethebest/Fair-n-Square/actions/runs/48407483172), `coverage` job 148673624824, at `507bcad`, 12/9 13:17–13:19 PST. 44 files, 819 tests.
  - All files: **96.77% statements, 90.71% branches, 99.58% functions, 96.57% lines.**
  - By folder (lines): `domain` 99.49%, `lib` 100%, `server` 90.38%, `server/actions` 94.65%, `server/queries` 90.26% (branches 73.33%), and `server/validation` 100%.
  - Files with the lowest line coverage: `src/server/db.ts` 0% (the tests swap in their own client), `server/queries/results.ts` 83.33%, `server/queries/progress.ts` 85.71%, `server/queries/assignments.ts` 88.23%, `server/actions/invites.ts` 88.88%, `server/queries/events.ts` 88.88%, and `server/queries/conflicts.ts` 88.88%.
  - The report is uploaded as artifact `coverage-report` (ID 16334858591).
- **Earlier reference:** 95.72% lines and 90.75% branches at `8902de9` (run 47595886824), per `docs/p3-evidence/README.md:65`.
- **Threshold config:** `vitest.coverage.config.mts:17-22`. Provider `v8`; include `src/domain/**`, `src/server/**`, and `src/lib/**`; exclude `**/*.test.ts`; `thresholds: { lines: 70 }`. CI's `coverage` job fails below it (ci.yml:145-188).
- **Limits:**
  - Only a lines threshold is set (no branch or function threshold).
  - `src/app` (UI) isn't measured at all; it is left to the 4 E2E tests (`docs/claude/testing-strategy.md`, Coverage).

---

## 4. Mutation testing (Stryker)

- **Config:** `stryker.config.mjs`. `testRunner: "vitest"` (line 11), `mutate: ["src/domain/**/*.ts", "!src/domain/**/*.test.ts"]` (13), `coverageAnalysis: "perTest"` (14), and **`thresholds: { high: 90, low: 80, break: 80 }`** (18). Run by hand with `npm run test:mutation`.
- **Recorded scores:**
  - `docs/explore/66-stryker.md:68` (PR #123, #66, merged 12/6 13:38 PST): **95.04%**, with 783 killed, 3 timed out, 39 survived, and 2 with no coverage, in about 10 s, exit 0.
  - The break threshold was shown to work: set to 99, the run printed "Final mutation score 94.92 under breaking threshold 99", exit 1 (line 69).
  - The trial run before the one fix scored 94.92% (782 / 3 / 40 / 2), with a per-file table at lines 26–37.
- **Later scores in explore notes (no counts given):**
  - 94.94% after #44 (`docs/explore/44-anomaly-flags.md:45`).
  - 95.77% after #46 (`docs/explore/46-progress-board.md:44`).
  - **95.65% after #45** (`docs/explore/45-conflicts.md:61`, "Results (2026-12-07)"; `conflicts.ts` 36 of 36 killed). This is the latest recorded score.
- **Update, 2026-12-10 10:51 PST:** `npm run test:mutation` on the #151 branch after merging `main` at `df84f3c` (its `src/` is identical to `df84f3c`'s): **95.91%**, with 1,051 killed, 3 timed out, 42 survived, and 3 with no coverage, done in 18 s, exit 0 ("Final mutation score of 95.91 is greater than or equal to break threshold 80"). Yunhong's review of #151 reports the same counts from her run on `df84f3c` on 12/9 19:09 PST.
- `docs/claude/testing-strategy.md` still quotes "95.04% on 2026-12-06".
- **Limits:**
  - Stryker is **not in CI** (CLAUDE.md: "Not in CI").
  - I did not re-run it, so no score has been measured on `507bcad`.
  - `npm audit` reports 5 moderate advisories, all in Stryker's dev dependencies (`docs/explore/66-stryker.md`, "5 new moderate advisories").

---

## 5. CI/CD

### 5.1 Workflows and jobs

| Workflow (file)                                                                              | Trigger                                                                                                                   | Jobs and what they run                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `CI` (`.github/workflows/ci.yml`, PR #99, #53, merged 12/5 16:06 PST)                        | every PR; push to `main` (ci.yml:9-12). `permissions: contents: read`, no secrets (14–16)                                 | `format` (`npm run format:check` = `prettier --check .`, l.44); `lint` (`npm run lint` = `eslint`, l.58); `typecheck` (`next typegen && tsc --noEmit`, l.78); `unit` (`npm test`, l.92); `hooks` (`npm run test:hooks`, l.107); `integration` (Postgres 17 service, `npm run test:integration`, l.109-143); `coverage` (Postgres 17, `npm run test:coverage`, uploads `coverage-report`, l.145-188); `audit` (`npm audit --audit-level=high`, l.204); `secrets` (gitleaks 8.30.1, pinned SHA-256, over the full history with `--config .gitleaks.toml --redact`, then a check that the custom rules catch random samples, l.206-252) |
| `E2E` (`e2e.yml`, PR #119, #61, merged 12/6 12:36 PST)                                       | every PR; push to `main`; fork PRs skipped (l.31)                                                                         | `organizer`: Postgres 17 service, `npm ci`, `db:generate`, `npx playwright install --with-deps chromium`, `npm run test:e2e`. Only that step gets `E2E_CLERK_SECRET_KEY` (l.67-72). Uploads `playwright-report/`                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `AI review` (`ai-review.yml`, PR #87, #56, merged 12/4 19:44 PST; hardened in PR #111, #110) | PR opened, synchronize, reopened, ready_for_review; fork PRs skipped (l.23)                                               | `review`: read-only token; a step writes the PR, issues, and diff to `.ai-review/`; `anthropics/claude-code-action` pinned to a SHA (v1.0.295, l.82) with `--tools Read` and `--setting-sources user`; then a check of the tools and tokens (l.146-175). `post`: the only write (`pull-requests: write`), `gh pr review --comment` (l.177-206)                                                                                                                                                                                                                                                                                       |
| `Deploy` (`deploy.yml`, PR #86, #55, merged 12/4 17:13 PST)                                  | PR opened, synchronize, reopened → `preview`; `workflow_run` of `CI` completed on `main` → `tip` + `production` (l.20-29) | `preview`: `vercel pull`, `npm ci`, `db:generate`, `vercel build`, **`npx prisma migrate deploy` on the shared Neon `preview` branch** (l.80-85), `vercel deploy --prebuilt`. `tip`: deploys only if CI succeeded on a push and the SHA is still the tip of `main` (l.94-121). `production`: environment `production`, `concurrency: production` with no cancel; `vercel pull`, `npm ci`, `db:generate`, `vercel build --prod`, **`npx prisma migrate deploy` after the build** (l.163-169), `vercel deploy --prebuilt --prod`. `VERCEL_TOKEN` is only in the pull and deploy steps' `env:` (#109)                                   |
| `CodeQL` (`codeql.yml`, PR #103, #58, merged 12/5 16:47 PST)                                 | every PR; push to `main`; weekly cron `17 6 * * 1` (l.7-13)                                                               | `analyze`: `github/codeql-action` v4, `javascript-typescript`, `build-mode: none`, `queries: security-extended` (l.34-43)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

Vercel's own Git deploys are off: `vercel.json:3` `"git": { "deploymentEnabled": false }`.

**Migrations:**

- Deploys run `prisma migrate deploy` after `vercel build` and before `vercel deploy`, against the preview or production Neon branch.
- The production job on `507bcad` logged "2 migrations found in prisma/migrations" and "No pending migrations to apply." (job 148674615840).
- Integration tests migrate a schema they create per run and drop it afterwards (`tests/integration/global-setup.ts:28,51-58`). E2E migrates its job database in `e2e/global-setup.ts:16,32-34`.
- Migrations on `main`: `20261119213730_create_event_rubric` and `20261203193138_add_judging_models`.

### 5.2 Rubric's 8 stages → evidence (latest runs)

| Rubric stage                            | Job                                              | Latest run, conclusion, time                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| --------------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Lint (ESLint + Prettier)             | CI `lint`, `format`                              | Run [48407483172](https://github.com/Odiethebest/Fair-n-Square/actions/runs/48407483172) on `main` `507bcad`, 12/9 13:17–13:19 PST, **success**: jobs `lint` 148673624808 and `format` 148673624710                                                                                                                                                                                                                                                                                   |
| 2. Typecheck (`tsc --noEmit`)           | CI `typecheck`                                   | same run, job 148673624919, success                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 3. Unit + integration tests             | CI `unit`, `integration`, `coverage` (+ `hooks`) | same run: 477, 342, and 819 tests, all success                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 4. E2E (Playwright)                     | E2E `organizer`                                  | Run [48407482775](https://github.com/Odiethebest/Fair-n-Square/actions/runs/48407482775) on `main` `507bcad`, **success**, 4/4 passed                                                                                                                                                                                                                                                                                                                                                 |
| 5. Security scan (`npm audit`)          | CI `audit`                                       | job 148673624838, success. Log: "5 moderate severity vulnerabilities", none high, so the gate passes                                                                                                                                                                                                                                                                                                                                                                                  |
| 6. AI PR review                         | AI review `review` + `post`                      | Run [48415861114](https://github.com/Odiethebest/Fair-n-Square/actions/runs/48415861114) on PR #146 (`5cf1e26`), 12/9 14:02 PST, **success**; review 6270072987 posted by `github-actions[bot]` at 14:03 PST. Latest run on a **code** PR: [48195127522](https://github.com/Odiethebest/Fair-n-Square/actions/runs/48195127522) on PR #144 (`be72234`), 12/8 16:20 PST, success; review 6251953413 at 16:21 PST, followed by Ziqi's human C.L.E.A.R. approval 6254850841 at 21:54 PST |
| 7. Preview deploy (Vercel)              | Deploy `preview`                                 | Run [48415861128](https://github.com/Odiethebest/Fair-n-Square/actions/runs/48415861128) on PR #146, job 148703616267 **success**; deployment 8424174425 success at 14:03 PST, `https://fair-n-square-g2ecxzvnd-odies-projects-95b21a15.vercel.app`. On code PR #144: run [48195126383](https://github.com/Odiethebest/Fair-n-Square/actions/runs/48195126383), success                                                                                                               |
| 8. Production deploy on merge to `main` | Deploy `tip` + `production`                      | Run [48407739685](https://github.com/Odiethebest/Fair-n-Square/actions/runs/48407739685) (`workflow_run` after CI 48407483172), `507bcad`: `tip` 148674554988 success, `production` 148674615840 success 13:19–13:20 PST; GitHub deployment 8423156342 (environment `production`) success at 13:20 PST, `https://fair-n-square-6dy5fl7pq-odies-projects-95b21a15.vercel.app`. Public alias **https://fair-n-square-ten.vercel.app** (README.md:53)                                    |

- The latest run of every workflow on `main` is green at `507bcad`: CI, E2E, CodeQL ([48407482868](https://github.com/Odiethebest/Fair-n-Square/actions/runs/48407482868), `analyze` success), and Deploy.
- Open PR #146 shows every check green: `format lint typecheck unit hooks integration coverage audit secrets organizer analyze CodeQL review post preview`, with `tip` and `production` skipped as designed (`gh pr view 146 --json statusCheckRollup`).

**Run history** (`gh run list --limit 300`, grouped by conclusion):

| Workflow         | Conclusions                         | First run      |
| ---------------- | ----------------------------------- | -------------- |
| CI on `main`     | 39 success                          | 12/5 15:42 PST |
| CI on PRs        | 76 success, 2 failure, 1 cancelled  |                |
| E2E on `main`    | 21 success, 3 failure               | 12/6 12:29 PST |
| E2E on PRs       | 44 success, 12 failure, 1 cancelled |                |
| Deploy on `main` | 38 success, 2 failure               | 12/4 14:58 PST |
| Deploy on PRs    | 93 success, 1 cancelled             |                |
| CodeQL on `main` | 36 success                          |                |
| AI review        | 91 success, 1 failure, 2 cancelled  | 12/4 19:12 PST |

- The 3 E2E failures on `main` were all on 12/6, the day E2E landed: 47698742247 (`a07d5c8`), 47704450159 (`9d75e4b`), and 47704844111 (`4816cbe`). Every `main` run since then has passed. I didn't open their logs, because E2E logs from 12/6–12/8 could hold Clerk tokens (§7).
- The 2 Deploy failures on `main` both failed at step "Migrate the production database" with `Error: P1001: Can't reach database server`: 47715894099 (`0ec1f7c`, 12/6 15:23 PST) and 47726121842 (`6d2bda8`, 12/6 17:00 PST). Later production deploys succeeded.
- The one AI review failure, 47594362502 (PR #108, 12/5 17:41 PST), ended with GitHub's "Skip output 'review' since it may contain secret". That led to #110 (`docs/explore/110-ai-review-secrets.md`, "Why now").

**Weaker than the rubric:** the whole pipeline is new. It was added between 12/4 and 12/6 (merge dates above), so features merged before then (for example #5 on 11/20, #15 and #16 on 12/2) never ran through CI on their PRs.

---

## 6. Security gates

| Gate (rubric)                                   | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Pre-commit secrets detection**                | `.githooks/pre-commit` runs `gitleaks git --pre-commit --staged --config .gitleaks.toml --redact`, and blocks when gitleaks isn't installed. A local check in a throwaway container showed a clean commit passing, a synthetic `ghp_…` token **blocked** (exit 1, `RuleID: github-pat`, `Secret: REDACTED`), and a missing gitleaks **blocked** (`docs/p3-evidence/README.md:15-23`). **Limit:** each clone opts in (`git config core.hooksPath .githooks`, CLAUDE.md), so nothing enforces it; CI's `secrets` job is the enforced backstop                                                                                                                         |
| CI secret scan (extra)                          | `secrets` job in `CI`: gitleaks over the full history. On `507bcad` (job 148673625006): checksum "OK", "369 commits scanned", "no leaks found", then "leaks found: 3" from the rule-check step's 3 generated samples, which is expected (ci.yml:236-252)                                                                                                                                                                                                                                                                                                                                                                                                            |
| **Dependency scanning**                         | `audit` job: `npm audit --audit-level=high` (ci.yml:190-204); success on `507bcad` with 5 moderate advisories and no high ones. `package.json` overrides `effect` to 3.22.1 for a high advisory in Prisma's pin (CLAUDE.md)                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **SAST**                                        | CodeQL `security-extended` on every PR, every push to `main`, and weekly. Latest `main` analysis 2359325287 at `507bcad`: 103 rules, 1 result. **Open alerts: 1**, #1 `js/incomplete-url-substring-sanitization` (security severity high), in a **test** file, `src/lib/security-headers.test.ts:185` (`source.includes("protect.clerk.com")` inside a test helper), open since 12/5 16:48 PST (`gh api …/code-scanning/alerts`). **Update, 12/10:** still the only open alert on `79979eb`; #155's `03bacdb` replaces the substring check with a host match (`host === "protect.clerk.com" \|\| host.endsWith(".protect.clerk.com")`), and the 38 tests still pass |
| **Security sub-agent**                          | `.claude/agents/security-reviewer.md`: `tools: Read, Grep, Glob` (line 4), with a test that keeps it read-only (`.claude/agents/tests/agents.test.mjs`). Uses with outcomes are listed in `docs/p3-evidence/README.md:50-61` (PRs #89, #99, #101 negative control, #104, #106, #107). PR #104's finding led to RED `d981302` → GREEN `d418491` (event-row lock). Later uses: PR #116 body ("No findings, at `b8e1394`"); `docs/explore/45-conflicts.md:62`; `1ae4ee9` body ("The security-reviewer sub-agent reported no findings")                                                                                                                                 |
| **Security criteria in the Definition of Done** | CLAUDE.md:137-144. `requireEventRole`, Zod validation, and "a test proving unauthorized roles are rejected" (l.140); "No secrets in code, logs, or client bundles" (l.141); judge screens checked at 375 px (l.142); AI disclosure and a C.L.E.A.R. review in the PR (l.143)                                                                                                                                                                                                                                                                                                                                                                                        |
| **OWASP Top 10 in CLAUDE.md**                   | `CLAUDE.md:135` imports `@docs/claude/security.md`, titled "Security (OWASP Top 10)" (l.1). It has sections for broken access control (l.3), injection (4), cryptographic failures and secrets (5), misconfiguration (6), vulnerable components (7), authentication failures (8), integrity and SSRF (9), E2E secrets (10), security gates (11–23), and logging (24)                                                                                                                                                                                                                                                                                                |

**AI review hardening (#110, PR #111, merged 12/5 20:26 PST):**

- Claude gets only Read (`--tools Read`), with no project settings (`--setting-sources user`). Reads of `.git/**`, `/proc/**`, the runner temp folder, and home config are denied (ai-review.yml:139-145).
- A step after Claude fails unless the session's init message lists exactly `["Read","StructuredOutput"]` and no MCP servers (l.159-165).
- The same step refuses a review matching `sk-ant-…|gh[pousr]_…|github_pat_…` (l.153-174).
- Posting happens in a separate job, with no checkout and no Claude (l.177-206).
- 15 tests check this (`.github/tests/ai-review.test.mjs`).
- Trigger: a review output withheld as a possible secret on PR #108. The old `CLAUDE_CODE_OAUTH_TOKEN` was deleted and revoked, and a new one set at 2026-12-06 01:53 UTC (12/5 17:53 PST) (`docs/explore/110-ai-review-secrets.md:7-9`).

**gitleaks custom rules (#105, PR #108, merged 12/5 21:15 PST):**

- `.gitleaks.toml` keeps the default rules (`useDefault = true`) and adds two:
  - `postgres-url-with-password`, for Postgres URLs with a password of 6+ characters, with the placeholders `PASSWORD` and `postgres` allowlisted.
  - `anthropic-oauth-token`, matching `sk-ant-o[ar]t\d{2}-…`.
- Reason: gitleaks 8.30.1's defaults missed a Neon `DATABASE_URL` and a `CLAUDE_CODE_OAUTH_TOKEN` (`docs/explore/105-secret-guards.md`, Findings table).
- Both the hook and CI load the file with `--config`, and CI checks that both rules and `github-pat` still catch fresh random samples (ci.yml:236-252).
- The same issue's audit found no secret in the tree or history, and GitHub secret scanning and push protection were on with no alerts (`105-secret-guards.md:5-8`).

**Branch protection on `main`** (`gh api repos/Odiethebest/Fair-n-Square/branches/main/protection`, 12/9):

- Required status checks: `format, lint, typecheck, unit, hooks, integration, coverage, audit, secrets, organizer` (`strict: false`).
- 1 approving review required (`dismiss_stale_reviews: false`, no code-owner reviews).
- `enforce_admins: true`; force pushes and deletions not allowed; signed commits, linear history, and conversation resolution not required.
- **Not required:** CodeQL `analyze`, AI review, and preview.
- **When it was turned on:** the open PR #146 body says protection was "enabled on December 9". So PRs merged before 12/9 were not gated by it. This is per PR #146 text, which isn't merged; the API shows only the current state.

Other gate-related facts:

- Deploy token scope (#109, PR #118): `.github/tests/deploy.test.mjs` (8 tests).
- E2E secret scope: `.github/tests/e2e.test.mjs` (9 tests).
- Structured denial logging:
  - `src/server/auth.ts:66` logs `authz_denied`.
  - `src/server/invite-lookup.ts:94` logs `invite_rejected`.
  - `src/server/actions/{team,assignments}.ts` log lock rejections.

---

## 7. Production-readiness facts

**Security headers** (`src/lib/security-headers.ts`, applied to every route by `next.config.ts:24-41`, `source: "/(.*)"`):

- **`Content-Security-Policy`** with these directives:
  - `default-src 'self'`
  - `script-src 'self' 'unsafe-inline'` + the Clerk Frontend API host + `https://cdn.protect.clerk.com`, and `'unsafe-eval'` **only in dev** (l.48-57)
  - `style-src 'self' 'unsafe-inline'`
  - `img-src 'self' blob: data: https://img.clerk.com`
  - `font-src 'self'`
  - `connect-src 'self'` + Clerk host + Clerk telemetry + `https://*.client.protect.clerk.com:*`
  - `worker-src 'self' blob:`
  - `object-src 'none'`
  - `base-uri 'self'`
  - `form-action 'self'`
  - **`frame-ancestors 'none'`** (l.42-71)
- **`Referrer-Policy: strict-origin-when-cross-origin`** (l.80).
- The build fails if `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` is missing or malformed (`next.config.ts:28-32`). The host parsed from the key must be a plain hostname, so a bad key can't change the policy's syntax (l.84-110).
- Built test-first: #15 and #82, in `src/lib/security-headers.test.ts`.
- **Limits:**
  - `script-src` allows `'unsafe-inline'`, because there are no nonces (a choice recorded in the comment at l.44-47).
  - The app sets no HSTS or `X-Content-Type-Options` itself.
- **Not verified live:** my `curl -sI https://fair-n-square-ten.vercel.app` was **denied by the permission system**, so I have no live status code or response headers. Run it by hand before citing either.

**E2E Clerk-token leak and fix (#144):**

- **What leaked:** when a test ended with a Clerk request in flight, `@clerk/testing` 2.3.3 logged the full Frontend API URL, which carries `__clerk_db_jwt` (a dev-browser token of the **E2E test** Clerk instance, not the one real users sign in to), in public CI logs (PR #144 body, "What leaked").
- **Fix:** `e2e/support/redact-logs.ts`. `redactClerkTokens` replaces `__clerk_db_jwt` and `__clerk_testing_token` values with `[redacted]`. `installConsoleRedaction` wraps `console.*`, and `playwright.config.ts` installs it before `.env` loads.
- **Tests:** 8 unit tests in `e2e/support/redact-logs.test.ts`, plus a check in `.github/tests/e2e.test.mjs`. 8 mutations were each caught (PR #144 body).
- **Merged:** 12/8 21:54 PST (`bdecb95`).
- **Seen working in a real worker:** in E2E run 48195126399, attempt 2 printed `__clerk_db_jwt=[redacted]` with 0 raw values (Yunhong's PR comment, 12/8 16:25 PST).
- **Cleanup:**
  - Ziqi's PR comment (12/8, about 22:10 PST): 22 of the 72 E2E runs since 12/6 had unmasked values; all 22 logs were deleted through the API and now return 404; the first `main` run after the merge (48239606284) had 0.
  - The Sprint 2 retro on `main` (`docs/sprints/sprint-2/retro.md:144`) adds that the test user's sessions in the Clerk test application were revoked the same night.
- **Related guard:** `assertTestClerkInstance` (`e2e/support/env.ts`, unit-tested in `env.test.ts`) refuses E2E keys that equal the app's keys or aren't `pk_test_`/`sk_test_` (`docs/claude/security.md:10`).

**Other notable facts:**

- **Clerk instance:** production runs on **Clerk's development instance** ("It uses Clerk's development instance for now", README.md:53). This is a readiness gap.
- **No auth in middleware:** `src/proxy.ts` runs `clerkMiddleware()` with no route protection (l.1-3). Authorization lives in server code (`requireEventRole`), by design (`docs/claude/security.md:3`).
- **Builds don't query the database:**
  - Builds use placeholder database URLs and every data route is dynamic (`deploy.yml:36-41`).
  - Production deploys only the tip of `main` after CI passes, never cancel mid-migration (`concurrency: production`, `cancel-in-progress: false`), and migrate only after a successful build (`deploy.yml:94-169`).
- **Prompt-injection guard:** the AI review treats PR text as data and never follows instructions in it (prompt, ai-review.yml:108).

---

## Gaps and things not verified

- The production URL's live status and headers were not checked (`curl` denied).
- No mutation score has been measured at `507bcad`. The latest recorded score is 95.65% on 12/7, and Stryker isn't in CI.
- Integration test count: CI's 342 is authoritative; the literal `it(` count is 190.
- Causes of the three 12/6 E2E failures on `main` were not checked.
- The branch protection start date (12/9) comes only from unmerged PR #146.
- `docs/p3-evidence/README.md:31` mislabels #5 as Ziqi's.
