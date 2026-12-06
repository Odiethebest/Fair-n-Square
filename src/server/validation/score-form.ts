import { z } from "zod";
import { MAX_COMMENT_LENGTH, type ScoreErrorCode } from "@/domain/judging";

/** The prefix of each score field's name: `score.<criterionId>`. */
export const SCORE_FIELD_PREFIX = "score.";

/** Payload sanity limits. The real rules live in src/domain/judging.ts. */
export const MAX_SCORE_FIELDS = 50;
export const MAX_SCORE_FIELD_LENGTH = 20;
/**
 * Room for the domain's MAX_COMMENT_LENGTH even if every character were a
 * CRLF line break, so a comment that's too long reaches the domain and gets
 * comment_too_long instead of invalid_request.
 */
export const MAX_COMMENT_FIELD_LENGTH = 2 * MAX_COMMENT_LENGTH;

const INTEGER_PATTERN = /^-?\d+$/;

const scoreFormSchema = z.object({
  teamId: z.cuid(),
  comment: z.string().max(MAX_COMMENT_FIELD_LENGTH),
  scores: z
    .array(z.tuple([z.cuid(), z.string().max(MAX_SCORE_FIELD_LENGTH)]))
    .max(MAX_SCORE_FIELDS),
});

export type SubmitScoresErrorCode =
  ScoreErrorCode | "invalid_request" | "submission_locked";

export type SubmitScoresError = {
  code: SubmitScoresErrorCode;
  path: (string | number)[];
};

/** The form's fields exactly as submitted, so a failed submit keeps them. */
export type EnteredScores = {
  /** Raw text per criterion ID. */
  scores: Record<string, string>;
  comment: string;
};

/** What the submit action returns to the scoring form after a failure. */
export type SubmitScoresState = {
  errors: SubmitScoresError[];
  entered?: EnteredScores;
};

export type ParsedScoreForm = {
  teamId: string;
  /** Null when blank, a number for an integer string, NaN otherwise. */
  scores: Record<string, number | null>;
  comment: string;
};

export type ParseScoreFormResult =
  | { ok: true; value: ParsedScoreForm; entered: EnteredScores }
  | { ok: false; error: "invalid_request" };

/**
 * Reads the scoring form. Only the shape and size caps are checked here; the
 * scale, the criteria, and the comment's length are src/domain/judging.ts's
 * call. The event ID is left to requireEventRole.
 */
export function parseScoreForm(formData: FormData): ParseScoreFormResult {
  const scoreFields: [string, unknown][] = [];
  for (const [name, value] of formData.entries()) {
    if (name.startsWith(SCORE_FIELD_PREFIX)) {
      scoreFields.push([name.slice(SCORE_FIELD_PREFIX.length), value]);
    }
  }

  const parsed = scoreFormSchema.safeParse({
    teamId: formData.get("teamId"),
    comment: formData.get("comment") ?? "",
    scores: scoreFields,
  });
  if (!parsed.success) {
    return { ok: false, error: "invalid_request" };
  }

  const scores: Record<string, number | null> = {};
  const enteredScores: Record<string, string> = {};
  for (const [criterionId, raw] of parsed.data.scores) {
    enteredScores[criterionId] = raw;
    scores[criterionId] = toScore(raw);
  }

  // Browsers send a textarea's line breaks as CRLF, but its maxLength counts
  // each as one character; store LF so both agree with the domain's limit.
  const comment = parsed.data.comment.replace(/\r\n?/g, "\n");

  return {
    ok: true,
    value: { teamId: parsed.data.teamId, scores, comment },
    entered: { scores: enteredScores, comment },
  };
}

function toScore(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") {
    return null;
  }
  return INTEGER_PATTERN.test(trimmed) ? Number(trimmed) : Number.NaN;
}
