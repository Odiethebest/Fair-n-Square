import type { Scale } from "@/domain/anomaly";
import type { ScoredAssignment } from "@/domain/scoring";

export type ProgressBoardInput = {
  /** Every team in the event, in the order the board lists them. */
  teams: ReadonlyArray<{ id: string; name: string }>;
  /** Every JUDGE member, in the order they joined: the first is Judge 1. */
  judges: ReadonlyArray<{ id: string }>;
  criteria: ReadonlyArray<{ id: string; weight: number }>;
  /** Every assignment in the event. */
  assignments: ReadonlyArray<ScoredAssignment>;
  scale: Scale;
};

export type ProgressTeamRow = {
  teamId: string;
  name: string;
  /** How many of its assignments are submitted. */
  submitted: number;
  /** How many assignments it has. */
  assigned: number;
  /** Numbers of the judges who haven't submitted, ascending. */
  missingJudges: number[];
  /** Outlier scores on this team, by judge number. */
  outliers: { judge: number; weightedScore: number; othersMean: number }[];
};

export type ProgressJudgeRow = {
  /** 1 for the judge who joined first. */
  number: number;
  submitted: number;
  assigned: number;
  /** Set when the judge is flagged flat, with the score they keep giving. */
  flat: { weightedScore: number } | null;
};

export type ProgressBoard = {
  teams: ProgressTeamRow[];
  judges: ProgressJudgeRow[];
};

/** RED stub (#46): replaced in GREEN. */
export function buildProgressBoard(input: ProgressBoardInput): ProgressBoard {
  void input;
  return { teams: [], judges: [] };
}
