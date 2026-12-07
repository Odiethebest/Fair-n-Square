import { SCORE_EQUALITY_TOLERANCE, type Assignment } from "@/domain/scoring";

/** A judge needs at least this many submissions to be flagged flat. */
export const FLAT_MIN_SUBMISSIONS = 3;
/** A score is compared only when at least this many other judges submitted for the team. */
export const OUTLIER_MIN_OTHER_JUDGES = 2;
/** A score this fraction of the scale range or more from the others' mean is an outlier. */
export const OUTLIER_SCALE_FRACTION = 0.3;

export type Scale = { scaleMin: number; scaleMax: number };

export type MissingFlag = { judgeId: string; teamId: string };
export type FlatFlag = { judgeId: string; weightedScore: number };
export type OutlierFlag = {
  judgeId: string;
  teamId: string;
  weightedScore: number;
  othersMean: number;
};

export type AnomalyFlags = {
  missing: MissingFlag[];
  flat: FlatFlag[];
  outliers: OutlierFlag[];
};

type Submitted = { judgeId: string; teamId: string; weightedScore: number };

/**
 * Flags for the organizer's progress board. The result names judges, so it
 * must never reach a team-facing view.
 */
export function detectAnomalies(
  assignments: ReadonlyArray<Assignment>,
  scale: Scale,
): AnomalyFlags {
  const missing: MissingFlag[] = [];
  const submitted: Submitted[] = [];
  for (const { judgeId, teamId, weightedScore } of assignments) {
    if (weightedScore === null) missing.push({ judgeId, teamId });
    else submitted.push({ judgeId, teamId, weightedScore });
  }
  return {
    missing,
    flat: flatJudges(submitted),
    outliers: outliers(submitted, scale),
  };
}

function groupBy(
  submitted: ReadonlyArray<Submitted>,
  key: (s: Submitted) => string,
): Map<string, Submitted[]> {
  const groups = new Map<string, Submitted[]>();
  for (const s of submitted) {
    const group = groups.get(key(s)) ?? [];
    group.push(s);
    groups.set(key(s), group);
  }
  return groups;
}

/**
 * Judges with at least FLAT_MIN_SUBMISSIONS submissions whose weighted scores
 * all lie within SCORE_EQUALITY_TOLERANCE (max − min, so the tolerance can't
 * chain), in the order of their first submission. Reports the first score.
 */
function flatJudges(submitted: ReadonlyArray<Submitted>): FlatFlag[] {
  const flat: FlatFlag[] = [];
  for (const [judgeId, own] of groupBy(submitted, (s) => s.judgeId)) {
    if (own.length < FLAT_MIN_SUBMISSIONS) continue;
    const scores = own.map((s) => s.weightedScore);
    if (Math.max(...scores) - Math.min(...scores) <= SCORE_EQUALITY_TOLERANCE) {
      flat.push({ judgeId, weightedScore: scores[0] });
    }
  }
  return flat;
}

/**
 * Submitted scores at least OUTLIER_SCALE_FRACTION of the scale range from the
 * mean of the other judges' submitted scores on the same team, when at least
 * OUTLIER_MIN_OTHER_JUDGES others submitted. Exactly the threshold counts,
 * within SCORE_EQUALITY_TOLERANCE. Input order.
 */
function outliers(
  submitted: ReadonlyArray<Submitted>,
  { scaleMin, scaleMax }: Scale,
): OutlierFlag[] {
  const threshold = OUTLIER_SCALE_FRACTION * (scaleMax - scaleMin);
  const byTeam = groupBy(submitted, (s) => s.teamId);
  const flagged: OutlierFlag[] = [];
  for (const { judgeId, teamId, weightedScore } of submitted) {
    const others = (byTeam.get(teamId) ?? []).filter(
      (s) => s.judgeId !== judgeId,
    );
    if (others.length < OUTLIER_MIN_OTHER_JUDGES) continue;
    const othersMean =
      others.reduce((sum, s) => sum + s.weightedScore, 0) / others.length;
    if (
      Math.abs(weightedScore - othersMean) >=
      threshold - SCORE_EQUALITY_TOLERANCE
    ) {
      flagged.push({ judgeId, teamId, weightedScore, othersMean });
    }
  }
  return flagged;
}
