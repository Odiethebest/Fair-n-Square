import type { EventStatus } from "@/domain/rubric";

/** The longest comment a judge may leave, after trimming. */
export const MAX_COMMENT_LENGTH = 2_000;

/** Stub for the [RED] commit (#57): every function returns a wrong answer. */
export function canEditSubmission(status: EventStatus): boolean {
  void status;
  return false;
}

/** The rubric a judge scores against: the event's scale and its criteria. */
export type ScoringRubric = {
  scaleMin: number;
  scaleMax: number;
  /** In the order the organizer entered them. */
  criteria: readonly { id: string }[];
};

/**
 * What the judge entered: one value per criterion ID (null when the field was
 * blank, NaN when it wasn't a number), and the comment as typed.
 */
export type ScoreSubmissionInput = {
  scores: Readonly<Record<string, number | null>>;
  comment: string;
};

export type ScoreErrorCode =
  | "score_missing"
  | "score_not_integer"
  | "score_out_of_range"
  | "comment_too_long";

export type ScoreError = { code: ScoreErrorCode; path: (string | number)[] };

export type ScoreSubmission = {
  /** One per criterion, in the rubric's order. */
  scores: { criterionId: string; value: number }[];
  /** Trimmed; null when blank. */
  comment: string | null;
};

export type ScoreSubmissionResult =
  { ok: true; value: ScoreSubmission } | { ok: false; errors: ScoreError[] };

export function validateScoreSubmission(
  rubric: ScoringRubric,
  input: ScoreSubmissionInput,
): ScoreSubmissionResult {
  void rubric;
  void input;
  return { ok: false, errors: [] };
}
