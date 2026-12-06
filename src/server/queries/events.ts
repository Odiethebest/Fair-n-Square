import { notFound } from "next/navigation";
import type { EventRole } from "@/domain/event-access";
import { buildEventList } from "@/domain/event-list";
import type { EventStatus } from "@/domain/rubric";
import { requireEventRole, requireUser } from "@/server/auth";
import { db } from "@/server/db";

export type MyEventDto = {
  id: string;
  name: string;
  status: EventStatus;
  /** Every role the user holds in the event, in the order organizer, judge, team. */
  roles: EventRole[];
  /** True only when the user is an organizer, so the list may link to the manage page. */
  canManage: boolean;
};

/**
 * The signed-in user's events for `/events`: one entry per event, newest
 * first, with every role they hold. A signed-out page request is redirected
 * to sign-in.
 *
 * This query spans events, so it can't call requireEventRole (which checks
 * one event). It is one of the three documented exceptions in
 * docs/claude/security.md: it calls requireUser(), takes no client input,
 * and filters every row by the session's userId. That userId must never come
 * from anywhere but the session.
 */
export async function listMyEvents(): Promise<MyEventDto[]> {
  const { userId } = await requireUser();

  const memberships = await db.eventMember.findMany({
    where: { userId },
    select: {
      role: true,
      event: {
        select: { id: true, name: true, status: true, createdAt: true },
      },
    },
  });

  return buildEventList(memberships);
}

export type ManageEventDto = {
  id: string;
  name: string;
  status: EventStatus;
  judgesPerTeam: number;
  scaleMin: number;
  scaleMax: number;
  criteria: { name: string; weight: number }[];
};

/** The organizer's view of one event: settings and rubric in entered order. */
export async function getManageEvent(
  eventId: unknown,
): Promise<ManageEventDto> {
  const access = await requireEventRole(eventId, ["ORGANIZER"]);

  const event = await db.event.findUnique({
    where: { id: access.eventId },
    select: {
      id: true,
      name: true,
      status: true,
      judgesPerTeam: true,
      scaleMin: true,
      scaleMax: true,
      criteria: {
        orderBy: { position: "asc" },
        select: { name: true, weight: true },
      },
    },
  });
  if (!event) {
    // Deleted between the role check and this read.
    notFound();
  }

  return {
    id: event.id,
    name: event.name,
    status: event.status,
    judgesPerTeam: event.judgesPerTeam,
    scaleMin: event.scaleMin,
    scaleMax: event.scaleMax,
    criteria: event.criteria.map((c) => ({ name: c.name, weight: c.weight })),
  };
}
