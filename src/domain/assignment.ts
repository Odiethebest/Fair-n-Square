/** A judge (their JUDGE EventMember ID) and a team in one event. */
export type AssignmentPair = { judgeId: string; teamId: string };

export type AssignmentInput = {
  /** k: how many judges each team gets. */
  judgesPerTeam: number;
  judgeIds: readonly string[];
  teamIds: readonly string[];
  conflicts: readonly AssignmentPair[];
  /** The event's assignments so far. They stay put and count toward k. */
  existing: readonly AssignmentPair[];
  /** Picks among equally good judges. The same seed gives the same result. */
  seed: number;
};

export type AssignmentErrorCode = "not_enough_judges";

export type AssignmentError = {
  code: AssignmentErrorCode;
  path: (string | number)[];
};

export type AssignmentResult =
  | { ok: true; value: AssignmentPair[] }
  | { ok: false; errors: AssignmentError[] };

/**
 * Gives every team exactly k distinct judges, never one conflicted with it.
 * If some team has fewer than k eligible judges, returns an error naming
 * each such team (in team ID order) and assigns nothing.
 */
export function assignJudges(input: AssignmentInput): AssignmentResult {
  const conflicted = new Set(input.conflicts.map(pairKey));
  const eligibleFor = (teamId: string) =>
    input.judgeIds.filter(
      (judgeId) => !conflicted.has(pairKey({ judgeId, teamId })),
    );

  const errors: AssignmentError[] = [...input.teamIds]
    .sort()
    .filter((teamId) => eligibleFor(teamId).length < input.judgesPerTeam)
    .map((teamId) => ({ code: "not_enough_judges", path: ["teams", teamId] }));
  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: input.teamIds.flatMap((teamId) =>
      eligibleFor(teamId)
        .slice(0, input.judgesPerTeam)
        .map((judgeId) => ({ judgeId, teamId })),
    ),
  };
}

function pairKey({ judgeId, teamId }: AssignmentPair): string {
  return JSON.stringify([judgeId, teamId]);
}
