import type { EventStatus } from "@/domain/rubric";

/** The longest comment a judge may leave, after trimming. */
export const MAX_COMMENT_LENGTH = 2_000;

/**
 * Locking: a judge can create or change their submission only while the
 * event is JUDGING. Every score write must check this.
 */
export function canEditSubmission(status: EventStatus): boolean {
  return status === "JUDGING";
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

/**
 * Checks a judge's submission against the rubric: one whole number per
 * criterion, within the event's scale, and a comment of at most
 * MAX_COMMENT_LENGTH characters after trimming. Only the rubric's criteria
 * are read, so a value for any other ID is ignored. Reports every failure.
 */
export function validateScoreSubmission(
  rubric: ScoringRubric,
  input: ScoreSubmissionInput,
): ScoreSubmissionResult {
  const errors: ScoreError[] = [];
  const scores: ScoreSubmission["scores"] = [];

  for (const { id } of rubric.criteria) {
    const value = input.scores[id] ?? null;
    const path = ["scores", id];
    if (value === null) {
      errors.push({ code: "score_missing", path });
    } else if (!Number.isInteger(value)) {
      errors.push({ code: "score_not_integer", path });
    } else if (value < rubric.scaleMin || value > rubric.scaleMax) {
      errors.push({ code: "score_out_of_range", path });
    } else {
      scores.push({ criterionId: id, value });
    }
  }

  const comment = input.comment.trim();
  if (comment.length > MAX_COMMENT_LENGTH) {
    errors.push({ code: "comment_too_long", path: ["comment"] });
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    value: { scores, comment: comment.length > 0 ? comment : null },
  };
}
