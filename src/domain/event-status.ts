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

/**
 * The allowed moves from each status: DRAFT → JUDGING → CLOSED → RELEASED,
 * plus CLOSED → JUDGING to reopen. RELEASED is final.
 */
const NEXT_STATUSES: Record<EventStatus, readonly EventStatus[]> = {
  DRAFT: ["JUDGING"],
  JUDGING: ["CLOSED"],
  CLOSED: ["JUDGING", "RELEASED"],
  RELEASED: [],
};

/** Checks one status change. Every move not in the table is rejected. */
export function transitionStatus(
  from: EventStatus,
  to: EventStatus,
): TransitionResult {
  if (NEXT_STATUSES[from].includes(to)) {
    return { ok: true, value: to };
  }
  return {
    ok: false,
    errors: [{ code: "transition_not_allowed", path: ["status"] }],
  };
}

/** The statuses an event can move to from `from`, in lifecycle order. */
export function nextStatuses(from: EventStatus): EventStatus[] {
  return [...NEXT_STATUSES[from]];
}

/**
 * The rubric (the criteria and their weights) can change only in DRAFT, so
 * every judge scores the same rubric. Any rubric write must check this.
 */
export function isRubricEditable(status: EventStatus): boolean {
  return status === "DRAFT";
}
