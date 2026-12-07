import type { ConflictErrorCode } from "@/domain/conflicts";
import type { FormError } from "@/server/validation/invite-forms";

/**
 * `conflicts_locked` means the event's status no longer allows changing
 * conflicts (src/domain/conflicts.ts, canEditConflicts).
 */
export type ConflictFormErrorCode =
  ConflictErrorCode | "invalid_request" | "conflicts_locked";

/**
 * What the conflict actions return to their forms. A declaration that
 * succeeds says whether it removed the pair's unsubmitted assignment, so the
 * organizer knows to re-run "Assign judges". Declaring a pair that is
 * already declared, or removing one that isn't, succeeds and changes nothing.
 */
export type ConflictFormState = {
  errors: FormError<ConflictFormErrorCode>[];
  saved?: true;
  assignmentRemoved?: boolean;
};

export type ParseJudgeConflictFormResult =
  | { ok: true; value: { teamId: string } }
  | { ok: false; error: "invalid_request" };

export type ParseOrganizerConflictFormResult =
  | { ok: true; value: { judgeId: string; teamId: string } }
  | { ok: false; error: "invalid_request" };

/** RED stub (#45): replaced in GREEN. */
export function parseJudgeConflictForm(
  formData: FormData,
): ParseJudgeConflictFormResult {
  void formData;
  return { ok: true, value: { teamId: "" } };
}

/** RED stub (#45): replaced in GREEN. */
export function parseOrganizerConflictForm(
  formData: FormData,
): ParseOrganizerConflictFormResult {
  void formData;
  return { ok: true, value: { judgeId: "", teamId: "" } };
}
