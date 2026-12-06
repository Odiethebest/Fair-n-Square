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
