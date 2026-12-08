export type CriterionScore = {
  /** Integer weight of the criterion; an event's weights sum to 100. */
  weight: number;
  /** Integer score the judge gave on the event's scale. */
  score: number;
};

export function weightedScore(scores: ReadonlyArray<CriterionScore>): number {
  return (
    scores.reduce((sum, { weight, score }) => sum + weight * score, 0) / 100
  );
}

function mean(values: ReadonlyArray<number>): number {
  return values.reduce((sum, x) => sum + x, 0) / values.length;
}

export function zScores(weightedScores: ReadonlyArray<number>): number[] {
  if (Math.max(...weightedScores) === Math.min(...weightedScores)) {
    return weightedScores.map(() => 0);
  }
  const judgeMean = mean(weightedScores);
  const variance = mean(weightedScores.map((x) => (x - judgeMean) ** 2));
  const sd = Math.sqrt(variance);
  return weightedScores.map((x) => (x - judgeMean) / sd);
}

export type Assignment = {
  judgeId: string;
  teamId: string;
  /** The judge's weighted score for the team, or null if not submitted. */
  weightedScore: number | null;
};

/** An assignment with the scores the judge entered, one per criterion. */
export type ScoredAssignment = {
  judgeId: string;
  teamId: string;
  submitted: boolean;
  scores: ReadonlyArray<{ criterionId: string; value: number }>;
};

/**
 * Each assignment's weighted score with the rubric's weights, or null when
 * it isn't submitted. Scores for criteria not in the rubric are ignored.
 * Input order.
 */
export function weighAssignments(
  criteria: ReadonlyArray<{ id: string; weight: number }>,
  assignments: ReadonlyArray<ScoredAssignment>,
): Assignment[] {
  const weights = new Map(criteria.map((c) => [c.id, c.weight]));
  return assignments.map((a) => ({
    judgeId: a.judgeId,
    teamId: a.teamId,
    weightedScore: a.submitted
      ? weightedScore(
          a.scores.flatMap(({ criterionId, value }) => {
            const weight = weights.get(criterionId);
            return weight === undefined ? [] : [{ weight, score: value }];
          }),
        )
      : null,
  }));
}

export function teamScores(
  assignments: ReadonlyArray<Assignment>,
): Map<string, number> {
  const submittedByJudge = new Map<
    string,
    { teamId: string; weightedScore: number }[]
  >();
  for (const { judgeId, teamId, weightedScore } of assignments) {
    if (weightedScore === null) continue;
    const submitted = submittedByJudge.get(judgeId) ?? [];
    submitted.push({ teamId, weightedScore });
    submittedByJudge.set(judgeId, submitted);
  }

  const zByTeam = new Map<string, number[]>();
  for (const submitted of submittedByJudge.values()) {
    const zs = zScores(submitted.map((s) => s.weightedScore));
    submitted.forEach(({ teamId }, i) => {
      const teamZs = zByTeam.get(teamId) ?? [];
      teamZs.push(zs[i]);
      zByTeam.set(teamId, teamZs);
    });
  }

  const result = new Map<string, number>();
  for (const [teamId, teamZs] of zByTeam) {
    result.set(teamId, mean(teamZs));
  }
  return result;
}

/**
 * Scores within this distance of each other count as equal when ranking and
 * when flagging anomalies (`anomaly.ts`).
 */
export const SCORE_EQUALITY_TOLERANCE = 1e-9;

function nearlyEqual(a: number, b: number): boolean {
  return Math.abs(a - b) <= SCORE_EQUALITY_TOLERANCE;
}

export type TeamResult = {
  teamId: string;
  score: number;
  meanWeightedScore: number;
};

export function rankTeams(
  teams: ReadonlyArray<TeamResult>,
): Array<{ teamId: string; rank: number }> {
  const sorted = [...teams].sort((x, y) => {
    if (!nearlyEqual(x.score, y.score)) return y.score - x.score;
    if (!nearlyEqual(x.meanWeightedScore, y.meanWeightedScore)) {
      return y.meanWeightedScore - x.meanWeightedScore;
    }
    if (x.teamId < y.teamId) return -1;
    if (x.teamId > y.teamId) return 1;
    return 0;
  });

  const ranked: Array<{ teamId: string; rank: number }> = [];
  sorted.forEach((team, i) => {
    const previous = sorted[i - 1];
    const fullyTied =
      i > 0 &&
      nearlyEqual(team.score, previous.score) &&
      nearlyEqual(team.meanWeightedScore, previous.meanWeightedScore);
    ranked.push({
      teamId: team.teamId,
      rank: fullyTied ? ranked[i - 1].rank : i + 1,
    });
  });
  return ranked;
}
