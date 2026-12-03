## Domain rules

These are product decisions and the source of truth for `src/domain`. Ask before changing any of them.

- **Weighted score** of an assignment = Σ(weight × score) / 100, on the event's scale.
- **Assignment, hard rules:** every team gets exactly k distinct judges; never a conflicted judge; if a team has fewer than k eligible judges, return an error that names it and never under-assign silently.
- **Assignment, soft rules:** spread load evenly (with no conflicts, max load − min load ≤ 1). Same input and seed give the same output. Re-running only fills gaps left by removed judges or new teams; existing assignments of active judges stay put.
- **Normalization:** for each judge, z = (weighted score − that judge's mean) / that judge's population standard deviation, over the judge's submitted assignments. If all of a judge's submitted weighted scores are equal (max === min, including a judge with one submission), all of that judge's z-scores are 0. Check this by equality, not by comparing the standard deviation to 0, because floating-point rounding can leave a tiny nonzero standard deviation for equal scores. A team's score is the mean z over its submitted assignments; a team with no submissions is unranked.
- **Invariant (property-tested):** adding a constant to every score from one judge, or multiplying them all by a positive constant, leaves every team's score unchanged.
- **Ranking:** team score, descending; ties go to the higher mean weighted score; if still tied, teams share the rank (1, 1, 3). Scores within 1e-9 count as equal.
- **Anomaly flags:** missing (assignment not submitted); flat (a judge with 3 or more submissions that all have the same weighted score); outlier (a weighted score that differs from the mean of at least 2 other judges on the same team by 30% or more of the scale range). Thresholds are named constants.
- **Locking:** judges can edit their own submission only while the event is `JUDGING`.
- **Visibility:** organizers see everything in their event. Judges see only their assigned teams and their own scores. Before `RELEASED`, teams see only their own team details. After `RELEASED`, all members see the ranking, and each team also sees its own per-criterion averages and comments. Judge names are never shown to teams. Nobody sees another event's data.
