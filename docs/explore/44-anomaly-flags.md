# Explore: #44 anomaly flags for the progress board (US6)

2026-12-06 · Explore phase (read-only) · Issue #44 · Branch `feat/44-anomaly-flags`, from `main` at 0ec1f7c, in the worktree `F:\projects\fns-44`. Started a day early, after #128's PR and #47's RED commit, because #44 is pure domain with no dependencies.

## Summary

A new pure module, `src/domain/anomaly.ts`, that implements `docs/claude/domain-rules.md`'s "Anomaly flags". Its input is `scoring.ts`'s `Assignment` (`judgeId`, `teamId`, `weightedScore` or null) plus the event's scale. No server, UI, or schema change: #46 (the progress board) will call it.

## Decision (Yunhong, 2026-12-06; Ziqi agreed in #127's review)

"The same weighted score" for the flat flag means within 1e-9, ranking's tolerance (`SCORE_EQUALITY_TOLERANCE` in `scoring.ts`). The same tolerance applies to the outlier boundary, so a difference of exactly 30% is flagged even when floating-point arithmetic lands a hair below it.

## Rules → tests

| #44 criterion                                                                   | Test                                                                                                                         |
| ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Missing: an unsubmitted assignment is flagged                                   | `missing` lists every assignment with a null score, in input order                                                           |
| Flat: a judge with ≥ 3 submissions all equal is flagged; 2 equal is not         | 3 equal → flagged; 2 equal → not; 3 within 1e-9 → flagged; one off by 0.001 → not; unsubmitted ones don't count toward the 3 |
| Outlier: ≥ 30% of the scale range from the mean of ≥ 2 other judges on the team | Above and below; other judges' unsubmitted scores ignored; 1 other judge → never                                             |
| Boundary: exactly 30% is flagged                                                | Scale 0–10 at exactly 3.0; scale 1–10 at 2.7 reached by float means; just under → not                                        |
| No Next.js, Prisma, Clerk, or `src/server` imports                              | A test reads the module's import lines                                                                                       |

Plus fast-check properties: with fewer than 3 judges on a team (fewer than 2 others) nothing is an outlier; shifting every score and the scale by the same amount changes no flag.

## Output shape

`detectAnomalies(assignments, { scaleMin, scaleMax })` returns `{ missing, flat, outliers }`:

- `missing`: `{ judgeId, teamId }[]`, input order;
- `flat`: `{ judgeId, weightedScore }[]`, in the order judges first appear;
- `outliers`: `{ judgeId, teamId, weightedScore, othersMean }[]`, input order.

The progress board is organizer-only, so judge IDs in the result are fine; #46 must not reuse it for a team-facing view.

## Results (2026-12-06, after steps 1–3)

Commits: 96feda5 (RED tests), 543a530 (RED stub), f72ef29 (RED exact-2.7 test), 9d29cd8 (test fix), b8f8e47 (GREEN).

| Check                                       | Result                                                                                         |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| RED                                         | 11 of 25 tests failed on assertions against the stub; none on imports                          |
| GREEN                                       | 25 of 25 pass; no test edited in the GREEN commit                                              |
| `npm test`                                  | 20 files, 386 tests pass                                                                       |
| `npm run typecheck`, `lint`, `format:check` | Pass                                                                                           |
| `npm run test:mutation`                     | 94.94% overall (threshold 80); `anomaly.ts` 93.55% (58 killed, 3 survived, 1 with no coverage) |

What happened along the way:

- **The RED commit failed on an import, not on assertions.** 543a530 added a stub (thresholds, types, and a `detectAnomalies` that returns no flags), as #61's RED did.
- **The exact-2.7 test was added after the RED review** (Yunhong's option (a)): the table above promised it, but the test used 7.8 against 5 (2.8). Score 2 against a floating-point mean of 4.699999999999999 gives 2.6999999999999993, below `0.3 * 9`; a precondition in the test checks that an exact comparison misses it.
- **That test was wrong at first.** With the others at 3.8 and 5.6, j3 (5.6 against 2.9) is also exactly 2.7 away, so GREEN correctly flagged two outliers. Claude had checked only j1. With Yunhong's approval, 9d29cd8 changed them to 4.6 and 4.8 (j2 1.2 away, j3 1.5) in a test-only commit before GREEN.
- **Tests that passed against the stub were shown to fail** by breaking the implementation, then reverting: requiring 1 other judge failed the fewer-than-3-judges property; measuring the range from 0 failed the shift property; dropping both tolerances failed the 1e-9 flat test and both floating-point boundary tests.
- **`scoring.ts`** still has the 7 survivors `66-stryker.md` accepted (91.46%), 3 lines lower because of the tolerance's doc comment.

### New mutants that weren't killed, all accepted

- `anomaly.ts:73`: `<=` versus `<` for a flat spread of exactly 1e-9, and `anomaly.ts:101`: `>=` versus `>` for a difference of exactly 30% − 1e-9. Weighted scores are integer scores times integer weights over 100, so neither value can occur. This is the same group as `scoring.ts:70`.
- `anomaly.ts:38`: a string pushed into the internal `submitted` list. Its `judgeId` and `teamId` are undefined, so it forms its own one-entry groups and is never flat or compared. The types forbid it, and no caller can see it.
- `anomaly.ts:94` (no coverage): the `?? []` after `byTeam.get(teamId)`. Every submitted assignment is in its own team's group, so the fallback only satisfies the type checker.
