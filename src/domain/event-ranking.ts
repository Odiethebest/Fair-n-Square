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

// RED stub (#59): replaced in the GREEN commit.
export function buildEventRanking(input: EventRankingInput): EventRankingRow[] {
  void input;
  return [];
}
