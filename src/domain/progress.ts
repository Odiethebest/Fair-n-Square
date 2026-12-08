import { detectAnomalies, type Scale } from "@/domain/anomaly";
import { weighAssignments, type ScoredAssignment } from "@/domain/scoring";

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

/**
 * The organizer's progress board: submissions per team and per judge, with
 * #44's anomaly flags (`detectAnomalies`). Judges appear only by number, in
 * the given order; assignments of anyone not in `judges` are skipped. The
 * board names judges, so it must never reach a team-facing view.
 */
export function buildProgressBoard(input: ProgressBoardInput): ProgressBoard {
  const numberOf = new Map(input.judges.map((j, i) => [j.id, i + 1]));
  const weighed = weighAssignments(
    input.criteria,
    input.assignments.filter((a) => numberOf.has(a.judgeId)),
  ).map((a) => ({ ...a, judge: numberOf.get(a.judgeId) ?? 0 }));
  const flags = detectAnomalies(weighed, input.scale);
  const byNumber = (x: number, y: number) => x - y;

  const teams = input.teams.map((team) => {
    const own = weighed.filter((a) => a.teamId === team.id);
    return {
      teamId: team.id,
      name: team.name,
      submitted: own.filter((a) => a.weightedScore !== null).length,
      assigned: own.length,
      missingJudges: own
        .filter((a) => a.weightedScore === null)
        .map((a) => a.judge)
        .sort(byNumber),
      outliers: flags.outliers
        .filter((o) => o.teamId === team.id)
        .map((o) => ({
          judge: numberOf.get(o.judgeId) ?? 0,
          weightedScore: o.weightedScore,
          othersMean: o.othersMean,
        }))
        .sort((x, y) => byNumber(x.judge, y.judge)),
    };
  });

  const judges = input.judges.map((judge, i) => {
    const own = weighed.filter((a) => a.judgeId === judge.id);
    const flat = flags.flat.find((f) => f.judgeId === judge.id);
    return {
      number: i + 1,
      submitted: own.filter((a) => a.weightedScore !== null).length,
      assigned: own.length,
      flat: flat ? { weightedScore: flat.weightedScore } : null,
    };
  });

  return { teams, judges };
}
