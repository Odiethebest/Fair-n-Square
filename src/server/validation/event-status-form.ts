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

/**
 * The only page a status form may return to besides the manage page. An
 * enum, so the field can never name another URL.
 */
const RETURN_TO_PAGES = ["results"] as const;

export type ReturnToPage = (typeof RETURN_TO_PAGES)[number];

const changeEventStatusFormSchema = z.object({
  to: z.enum(EVENT_STATUSES),
  returnTo: z.enum(RETURN_TO_PAGES).optional(),
});

export type ParseChangeEventStatusFormResult =
  | { ok: true; value: { to: EventStatus; returnTo?: ReturnToPage } }
  | { ok: false; error: "invalid_request" };

/**
 * Reads the target status, and the optional page to return to, from a
 * status form. Only the shape is checked here; whether the move is allowed
 * is src/domain/event-status.ts's call. The event ID is left to
 * requireEventRole, which validates it itself.
 */
export function parseChangeEventStatusForm(
  formData: FormData,
): ParseChangeEventStatusFormResult {
  const parsed = changeEventStatusFormSchema.safeParse({
    to: formData.get("to"),
    returnTo: formData.get("returnTo") ?? undefined,
  });
  if (!parsed.success) {
    return { ok: false, error: "invalid_request" };
  }
  const { to, returnTo } = parsed.data;
  return {
    ok: true,
    value: returnTo === undefined ? { to } : { to, returnTo },
  };
}
