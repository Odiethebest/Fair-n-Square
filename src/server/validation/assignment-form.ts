import type { AssignmentErrorCode } from "@/domain/assignment";
import type { FormError } from "@/server/validation/invite-forms";

/**
 * `assignment_locked` means the event's status no longer allows assigning
 * (src/domain/assignment.ts, canAssignJudges).
 */
export type AssignJudgesErrorCode = AssignmentErrorCode | "assignment_locked";

/**
 * What the assign-judges action returns: on success, how many assignments
 * it added (0 when every team already had its judges); on failure, the
 * errors, with each short team's ID in `path`. The form has no field but
 * the event ID, which requireEventRole validates itself.
 */
export type AssignJudgesState = {
  errors: FormError<AssignJudgesErrorCode>[];
  added?: number;
};
