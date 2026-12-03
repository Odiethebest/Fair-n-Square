import { hasEventRole, type EventRole } from "@/domain/event-access";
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
  /** True when the user may open the event's manage page. */
  canManage: boolean;
};

/** The order roles are listed in, whatever order the memberships came in. */
const ROLE_ORDER: readonly EventRole[] = ["ORGANIZER", "JUDGE", "TEAM"];

type EventGroup = {
  event: EventListMembership["event"];
  roles: Set<EventRole>;
};

/**
 * Folds the user's memberships into one entry per event, newest first by the
 * event's creation time, with ties broken by ascending event ID. Each entry
 * lists every role the user holds in that event once, in ROLE_ORDER.
 */
export function buildEventList(
  memberships: readonly EventListMembership[],
): EventListEntry[] {
  const groups = new Map<string, EventGroup>();
  for (const { role, event } of memberships) {
    const group = groups.get(event.id);
    if (group) {
      group.roles.add(role);
    } else {
      groups.set(event.id, { event, roles: new Set([role]) });
    }
  }

  return [...groups.values()]
    .sort(compareNewestFirst)
    .map(({ event, roles }): EventListEntry => ({
      id: event.id,
      name: event.name,
      status: event.status,
      roles: ROLE_ORDER.filter((role) => roles.has(role)),
      // The same organizer rule that guards the manage page.
      canManage: hasEventRole(
        [...roles].map((role) => ({ eventId: event.id, role })),
        event.id,
        ["ORGANIZER"],
      ),
    }));
}

function compareNewestFirst(a: EventGroup, b: EventGroup): number {
  const byTime = b.event.createdAt.getTime() - a.event.createdAt.getTime();
  if (byTime !== 0) {
    return byTime;
  }
  // Code-unit order, not localeCompare, so the result doesn't depend on locale.
  if (a.event.id < b.event.id) {
    return -1;
  }
  return a.event.id > b.event.id ? 1 : 0;
}
