import { z } from "zod";
import { EVENT_STATUSES, type StatusErrorCode } from "@/domain/event-status";
import type { EventStatus } from "@/domain/rubric";

export type ChangeEventStatusErrorCode =
  StatusErrorCode | "invalid_request" | "status_changed";

export type ChangeEventStatusError = {
  code: ChangeEventStatusErrorCode;
  path: (string | number)[];
};

/** What the change-status action returns to the manage page after a failure. */
export type ChangeEventStatusState = { errors: ChangeEventStatusError[] };

const changeEventStatusFormSchema = z.object({ to: z.enum(EVENT_STATUSES) });

export type ParseChangeEventStatusFormResult =
  | { ok: true; value: { to: EventStatus } }
  | { ok: false; error: "invalid_request" };

/**
 * Reads the target status from a manage-page status form. Only the shape is
 * checked here; whether the move is allowed is src/domain/event-status.ts's
 * call. The event ID is left to requireEventRole, which validates it itself.
 */
export function parseChangeEventStatusForm(
  formData: FormData,
): ParseChangeEventStatusFormResult {
  const parsed = changeEventStatusFormSchema.safeParse({
    to: formData.get("to"),
  });
  if (!parsed.success) {
    return { ok: false, error: "invalid_request" };
  }
  return { ok: true, value: { to: parsed.data.to } };
}
