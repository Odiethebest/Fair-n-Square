import type { Assignment } from "@/domain/scoring";

// RED stub for #44: the thresholds and result shape only. GREEN implements
// detectAnomalies.

export const FLAT_MIN_SUBMISSIONS = 3;
export const OUTLIER_MIN_OTHER_JUDGES = 2;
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

export function detectAnomalies(
  assignments: ReadonlyArray<Assignment>,
  scale: Scale,
): AnomalyFlags {
  void assignments;
  void scale;
  return { missing: [], flat: [], outliers: [] };
}
