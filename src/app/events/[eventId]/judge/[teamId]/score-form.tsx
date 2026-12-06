"use client";

import { useActionState, useId, useState } from "react";
import { MAX_COMMENT_LENGTH } from "@/domain/judging";
import { submitScores } from "@/server/actions/judging";
import {
  SCORE_FIELD_PREFIX,
  type EnteredScores,
  type SubmitScoresErrorCode,
  type SubmitScoresState,
} from "@/server/validation/score-form";

const ERROR_MESSAGES: Record<SubmitScoresErrorCode, string> = {
  invalid_request: "The form couldn't be read. Reload the page and try again.",
  submission_locked:
    "Scoring is closed for this event, so your scores weren't saved.",
  score_missing: "Enter a score.",
  score_not_integer: "Enter a whole number.",
  score_out_of_range: "The score is outside the event's scale.",
  comment_too_long: `Keep the comment to ${MAX_COMMENT_LENGTH} characters or fewer.`,
};

const INITIAL_STATE: SubmitScoresState = { errors: [] };

const inputClass =
  "w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-base disabled:bg-zinc-100 disabled:text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:disabled:bg-zinc-800 aria-[invalid=true]:border-red-600 dark:aria-[invalid=true]:border-red-400";
const errorClass = "mt-1 text-sm text-red-700 dark:text-red-400";

type Props = {
  eventId: string;
  teamId: string;
  canEdit: boolean;
  scaleMin: number;
  scaleMax: number;
  criteria: { id: string; name: string; weight: number }[];
  savedScores: Record<string, number>;
  savedComment: string;
};

function savedValues(
  criteria: Props["criteria"],
  savedScores: Props["savedScores"],
  savedComment: string,
): EnteredScores {
  return {
    scores: Object.fromEntries(
      criteria.map((c) => [c.id, savedScores[c.id]?.toString() ?? ""]),
    ),
    comment: savedComment,
  };
}

export function ScoreForm({
  eventId,
  teamId,
  canEdit,
  scaleMin,
  scaleMax,
  criteria,
  savedScores,
  savedComment,
}: Props) {
  const [state, formAction, pending] = useActionState(
    submitScores,
    INITIAL_STATE,
  );
  // Starts from what was entered (after a full-page POST) or the saved
  // submission.
  const [values, setValues] = useState<EnteredScores>(
    () => state.entered ?? savedValues(criteria, savedScores, savedComment),
  );
  const id = useId();

  // Each failed submit carries what the server received; adopt it so the
  // fields show exactly what was checked.
  const [adoptedState, setAdoptedState] = useState(state);
  if (state !== adoptedState) {
    setAdoptedState(state);
    if (state.entered) {
      setValues(state.entered);
    }
  }

  // Hide the last errors while the next submit is in flight, so the summary
  // is announced again when the new result arrives.
  const errors = pending ? [] : state.errors;
  const formErrors = errors
    .filter((e) => e.path.length === 0)
    .map((e) => ERROR_MESSAGES[e.code]);

  function fieldErrors(path: string[]): string[] {
    return errors
      .filter(
        (e) =>
          e.path.length === path.length &&
          e.path.every((part, index) => part === path[index]),
      )
      .map((e) => ERROR_MESSAGES[e.code]);
  }

  const fieldErrorCount = errors.length - formErrors.length;
  const disabled = !canEdit || pending;
  const commentErrors = fieldErrors(["comment"]);

  return (
    <form action={formAction} noValidate className="mt-6 space-y-5">
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="teamId" value={teamId} />

      <div role="alert" aria-live="assertive">
        {(formErrors.length > 0 || fieldErrorCount > 0) && (
          <div className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-300">
            {formErrors.map((message) => (
              <p key={message}>{message}</p>
            ))}
            {fieldErrorCount > 0 && (
              <p>Fix the highlighted fields and submit again.</p>
            )}
          </div>
        )}
      </div>

      <p className="text-sm text-zinc-500 dark:text-zinc-400">
        Score each criterion from {scaleMin} to {scaleMax}.
      </p>

      {criteria.map((criterion) => {
        const inputId = `${id}-score-${criterion.id}`;
        const errorId = `${inputId}-error`;
        const messages = fieldErrors(["scores", criterion.id]);
        return (
          <div key={criterion.id}>
            <label htmlFor={inputId} className="block font-medium break-words">
              {criterion.name}{" "}
              <span className="text-sm font-normal text-zinc-500 dark:text-zinc-400">
                ({criterion.weight}%)
              </span>
            </label>
            <input
              id={inputId}
              name={`${SCORE_FIELD_PREFIX}${criterion.id}`}
              type="number"
              inputMode="numeric"
              step={1}
              min={scaleMin}
              max={scaleMax}
              required
              disabled={disabled}
              value={values.scores[criterion.id] ?? ""}
              onChange={(event) => {
                const text = event.target.value;
                setValues((current) => ({
                  ...current,
                  scores: { ...current.scores, [criterion.id]: text },
                }));
              }}
              aria-invalid={messages.length > 0}
              aria-describedby={messages.length > 0 ? errorId : undefined}
              className={`mt-1 ${inputClass}`}
            />
            {messages.length > 0 && (
              <p id={errorId} className={errorClass}>
                {messages.join(" ")}
              </p>
            )}
          </div>
        );
      })}

      <div>
        <label htmlFor={`${id}-comment`} className="block font-medium">
          Comment{" "}
          <span className="text-sm font-normal text-zinc-500 dark:text-zinc-400">
            (optional; the team sees it after results are released)
          </span>
        </label>
        <textarea
          id={`${id}-comment`}
          name="comment"
          rows={4}
          maxLength={MAX_COMMENT_LENGTH}
          disabled={disabled}
          value={values.comment}
          onChange={(event) => {
            const text = event.target.value;
            setValues((current) => ({ ...current, comment: text }));
          }}
          aria-invalid={commentErrors.length > 0}
          aria-describedby={
            commentErrors.length > 0 ? `${id}-comment-error` : undefined
          }
          className={`mt-1 ${inputClass}`}
        />
        {commentErrors.length > 0 && (
          <p id={`${id}-comment-error`} className={errorClass}>
            {commentErrors.join(" ")}
          </p>
        )}
      </div>

      {canEdit ? (
        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-md bg-zinc-900 px-4 py-3 font-medium text-white hover:bg-zinc-700 disabled:opacity-60 sm:w-auto dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
        >
          {pending ? "Submitting…" : "Submit scores"}
        </button>
      ) : (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Scoring is closed, so these scores can no longer be changed.
        </p>
      )}
    </form>
  );
}
