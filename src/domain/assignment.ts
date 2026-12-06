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

// RED stub (#43): replaced in the GREEN commit.
export function assignJudges(input: AssignmentInput): AssignmentResult {
  void input;
  return { ok: true, value: [] };
}
