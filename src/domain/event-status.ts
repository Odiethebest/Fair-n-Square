import type { EventStatus } from "@/domain/rubric";

/** Every status, in lifecycle order. */
export const EVENT_STATUSES = [
  "DRAFT",
  "JUDGING",
  "CLOSED",
  "RELEASED",
] as const satisfies readonly EventStatus[];

export type StatusErrorCode = "transition_not_allowed";

export type StatusError = { code: StatusErrorCode; path: (string | number)[] };

export type TransitionResult =
  { ok: true; value: EventStatus } | { ok: false; errors: StatusError[] };

/** Stub for the RED step: the real rule comes in GREEN. */
export function transitionStatus(
  _from: EventStatus,
  _to: EventStatus,
): TransitionResult {
  return { ok: false, errors: [] };
}

/** Stub for the RED step: the real rule comes in GREEN. */
export function nextStatuses(_from: EventStatus): EventStatus[] {
  return [];
}
