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

  // Each team takes the least-loaded eligible judges. With no conflicts the
  // loads stay within one of each other (docs/explore/43-assign-judges.md).
  const load = new Map(input.judgeIds.map((judgeId) => [judgeId, 0]));
  const loadOf = (judgeId: string) => load.get(judgeId) ?? 0;
  const pairs: AssignmentPair[] = [];
  for (const teamId of input.teamIds) {
    const picked = eligibleFor(teamId)
      .sort((a, b) => loadOf(a) - loadOf(b))
      .slice(0, input.judgesPerTeam);
    for (const judgeId of picked) {
      load.set(judgeId, loadOf(judgeId) + 1);
      pairs.push({ judgeId, teamId });
    }
  }
  return { ok: true, value: pairs };
}

// RED stub (#43): replaced in the GREEN commit.
export function assignmentSeed(eventId: string): number {
  void eventId;
  return 0;
}

function pairKey({ judgeId, teamId }: AssignmentPair): string {
  return JSON.stringify([judgeId, teamId]);
}
