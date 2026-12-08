import type { ConflictSource } from "@/domain/conflicts";
import type { ConflictFormErrorCode } from "@/server/validation/conflict-form";

/** Who sees the message: the judge on their own page, or an organizer. */
export type ConflictAudience = "judge" | "organizer";

const ERROR_MESSAGES: Record<
  ConflictAudience,
  Record<ConflictFormErrorCode, string>
> = {
  judge: {
    conflict_after_submission:
      "You already submitted scores for this team, so the conflict can't be recorded in the app, and your score stays. Tell the organizer so they can decide what to do.",
    conflicts_locked:
      "Judging is closed, so conflicts can't change. Reload the page to see the event's status now.",
    invalid_request: "Something went wrong. Reload the page and try again.",
  },
  organizer: {
    conflict_after_submission:
      "This judge already submitted scores for this team, so the conflict can't be declared.",
    conflicts_locked:
      "Judging is closed, so conflicts can't change. Reload the page to see the event's status now.",
    invalid_request: "Pick a judge and a team, then try again.",
  },
};

export function conflictErrorMessage(
  audience: ConflictAudience,
  code: ConflictFormErrorCode,
): string {
  return ERROR_MESSAGES[audience][code];
}

const SOURCE_LABELS: Record<
  ConflictAudience,
  Record<ConflictSource, string>
> = {
  judge: { JUDGE: "Declared by you", ORGANIZER: "Declared by the organizer" },
  organizer: {
    JUDGE: "Declared by the judge",
    ORGANIZER: "Declared by an organizer",
  },
};

export function conflictSourceLabel(
  audience: ConflictAudience,
  source: ConflictSource,
): string {
  return SOURCE_LABELS[audience][source];
}
