import type { EventRole } from "@/domain/event-access";
import type { EventStatus } from "@/domain/rubric";

/** One of the user's memberships, with the event it belongs to. */
export type EventListMembership = {
  role: EventRole;
  event: { id: string; name: string; status: EventStatus; createdAt: Date };
};

/** One event in the user's list, with every role they hold in it. */
export type EventListEntry = {
  id: string;
  name: string;
  status: EventStatus;
  roles: EventRole[];
};

/**
 * Folds the user's memberships into one entry per event, newest first.
 * Stub for the RED step of plan 1/4.
 */
export function buildEventList(
  memberships: readonly EventListMembership[],
): EventListEntry[] {
  void memberships;
  return [];
}
