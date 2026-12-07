import { z } from "zod";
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

const judgeConflictFormSchema = z.object({ teamId: z.cuid() });

const organizerConflictFormSchema = z.object({
  judgeId: z.cuid(),
  teamId: z.cuid(),
});

/**
 * Reads a judge's conflict form: only the team. The judge is always the
 * caller's own JUDGE membership, so a judgeId sent by the client is never
 * read. Whether the team is in the event is the action's check; the event
 * ID is left to requireEventRole.
 */
export function parseJudgeConflictForm(
  formData: FormData,
): ParseJudgeConflictFormResult {
  const parsed = judgeConflictFormSchema.safeParse({
    teamId: formData.get("teamId"),
  });
  if (!parsed.success) {
    return { ok: false, error: "invalid_request" };
  }
  return { ok: true, value: parsed.data };
}

/**
 * Reads an organizer's conflict form: the judge's membership ID and the
 * team ID. Only their shape is checked here; the action checks that both
 * belong to the event and that the member is a JUDGE.
 */
export function parseOrganizerConflictForm(
  formData: FormData,
): ParseOrganizerConflictFormResult {
  const parsed = organizerConflictFormSchema.safeParse({
    judgeId: formData.get("judgeId"),
    teamId: formData.get("teamId"),
  });
  if (!parsed.success) {
    return { ok: false, error: "invalid_request" };
  }
  return { ok: true, value: parsed.data };
}
