import { rankTeams, teamScores, weightedScore } from "@/domain/scoring";

export type EventRankingInput = {
  /** Every team in the event. */
  teams: ReadonlyArray<{ id: string; name: string }>;
  criteria: ReadonlyArray<{ id: string; weight: number }>;
  /** Every assignment in the event. `judgeId` is used only to normalize. */
  assignments: ReadonlyArray<{
    judgeId: string;
    teamId: string;
    submitted: boolean;
    scores: ReadonlyArray<{ criterionId: string; value: number }>;
  }>;
};

/** One team as the organizer's results page shows it. */
export type EventRankingRow = {
  teamId: string;
  name: string;
  /** Null for a team with no submitted assignments (unranked). */
  rank: number | null;
  /** The mean z-score over its submitted assignments, or null if none. */
  score: number | null;
  /** The mean weighted score over its submitted assignments, or null. */
  meanWeightedScore: number | null;
  /** How many of its assignments are submitted. */
  submitted: number;
  /** How many assignments it has. */
  assigned: number;
};

/**
 * Every team with its rank, normalized score, mean weighted score, and
 * submission counts, by the rules in src/domain/scoring.ts. Ranked teams
 * come first, by rank, then name; teams with no submitted assignment are
 * unranked and come after, by name. Scores for criteria not in the rubric
 * are ignored.
 */
export function buildEventRanking(input: EventRankingInput): EventRankingRow[] {
  const weights = new Map(input.criteria.map((c) => [c.id, c.weight]));
  const weighted = input.assignments
    .filter((a) => a.submitted)
    .map((a) => ({
      judgeId: a.judgeId,
      teamId: a.teamId,
      weightedScore: weightedScore(
        a.scores.flatMap(({ criterionId, value }) => {
          const weight = weights.get(criterionId);
          return weight === undefined ? [] : [{ weight, score: value }];
        }),
      ),
    }));

  const scores = teamScores(weighted);
  const meanWeighted = new Map(
    [...scores.keys()].map((teamId) => [
      teamId,
      mean(
        weighted.filter((w) => w.teamId === teamId).map((w) => w.weightedScore),
      ),
    ]),
  );
  const ranks = new Map(
    rankTeams(
      [...scores].map(([teamId, score]) => ({
        teamId,
        score,
        meanWeightedScore: meanWeighted.get(teamId) ?? 0,
      })),
    ).map(({ teamId, rank }) => [teamId, rank]),
  );

  const rows: EventRankingRow[] = input.teams.map((team) => {
    const own = input.assignments.filter((a) => a.teamId === team.id);
    return {
      teamId: team.id,
      name: team.name,
      rank: ranks.get(team.id) ?? null,
      score: scores.get(team.id) ?? null,
      meanWeightedScore: meanWeighted.get(team.id) ?? null,
      submitted: own.filter((a) => a.submitted).length,
      assigned: own.length,
    };
  });
  const ranked = rows
    .filter((row) => row.rank !== null)
    .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0) || byName(a, b));
  const unranked = rows.filter((row) => row.rank === null).sort(byName);
  return [...ranked, ...unranked];
}

function mean(values: ReadonlyArray<number>): number {
  return values.reduce((sum, x) => sum + x, 0) / values.length;
}

/** By name in UTF-16 code unit order, so no locale is involved. */
function byName(a: { name: string }, b: { name: string }): number {
  if (a.name === b.name) {
    return 0;
  }
  return a.name < b.name ? -1 : 1;
}
