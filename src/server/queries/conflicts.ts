import { notFound } from "next/navigation";
import { canEditConflicts, type ConflictSource } from "@/domain/conflicts";
import type { EventStatus } from "@/domain/rubric";
import { requireEventRole } from "@/server/auth";
import { db } from "@/server/db";

/**
 * The judge's conflicts page: every team of the event, so a judge can
 * declare a conflict before assignment (#45, Q1). Only each team's ID and
 * name, never its description, table number, or demo URL; and only this
 * judge's own conflicts.
 */
export type JudgeConflictsDto = {
  eventId: string;
  eventName: string;
  status: EventStatus;
  /** True while the event is DRAFT or JUDGING (src/domain/conflicts.ts). */
  canEdit: boolean;
  /** Every team of the event, by name. */
  teams: { teamId: string; name: string; conflict: ConflictSource | null }[];
};

/**
 * The organizer's conflicts page. Judges appear by number in the order they
 * joined, as on the assignments page; their membership ID is there only as
 * the form's value. Clerk user IDs never leave the server.
 */
export type ConflictsPageDto = {
  id: string;
  name: string;
  status: EventStatus;
  canEdit: boolean;
  judges: { id: string; number: number; isYou: boolean }[];
  /** In the order the teams were added. */
  teams: { id: string; name: string }[];
  /** By judge number, then in team order. */
  conflicts: {
    judgeId: string;
    judgeNumber: number;
    teamId: string;
    teamName: string;
    declaredBy: ConflictSource;
  }[];
};

/** Oldest first; the ID breaks a tie so the order is always the same. */
const OLDEST_FIRST = [{ createdAt: "asc" as const }, { id: "asc" as const }];

/**
 * The judge's conflicts page: every team of the event by name, marked with
 * this judge's own conflict, if any. Judges only. The conflicts are filtered
 * by the caller's JUDGE membership, so another judge's never appear.
 */
export async function getJudgeConflicts(
  eventId: unknown,
): Promise<JudgeConflictsDto> {
  const access = await requireEventRole(eventId, ["JUDGE"]);

  const event = await db.event.findUnique({
    where: { id: access.eventId },
    select: {
      id: true,
      name: true,
      status: true,
      teams: {
        orderBy: [{ name: "asc" }, { id: "asc" }],
        select: { id: true, name: true },
      },
      conflicts: {
        where: { judge: { userId: access.userId, role: "JUDGE" } },
        select: { teamId: true, declaredBy: true },
      },
    },
  });
  if (!event) {
    // Deleted between the role check and this read.
    notFound();
  }

  const conflictOn = new Map(
    event.conflicts.map((conflict) => [conflict.teamId, conflict.declaredBy]),
  );
  return {
    eventId: event.id,
    eventName: event.name,
    status: event.status,
    canEdit: canEditConflicts(event.status),
    teams: event.teams.map((team) => ({
      teamId: team.id,
      name: team.name,
      conflict: conflictOn.get(team.id) ?? null,
    })),
  };
}

/**
 * The organizer's conflicts page: every judge by number, every team in the
 * order added, and the event's conflicts. Organizers only.
 */
export async function getConflictsPage(
  eventId: unknown,
): Promise<ConflictsPageDto> {
  const access = await requireEventRole(eventId, ["ORGANIZER"]);

  const event = await db.event.findUnique({
    where: { id: access.eventId },
    select: {
      id: true,
      name: true,
      status: true,
      // The foreign key proves only membership, so read JUDGE rows only.
      members: {
        where: { role: "JUDGE" },
        orderBy: OLDEST_FIRST,
        select: { id: true, userId: true },
      },
      teams: { orderBy: OLDEST_FIRST, select: { id: true, name: true } },
      conflicts: {
        select: { judgeId: true, teamId: true, declaredBy: true },
      },
    },
  });
  if (!event) {
    // Deleted between the role check and this read.
    notFound();
  }

  const judges = event.members.map((member, index) => ({
    id: member.id,
    number: index + 1,
    isYou: member.userId === access.userId,
  }));
  const judgeNumber = new Map(judges.map((judge) => [judge.id, judge.number]));
  const teamIndex = new Map(event.teams.map((team, index) => [team.id, index]));

  // Conflicts of anyone who isn't a JUDGE member can't be listed by number,
  // so they are skipped (the actions never write one).
  const conflicts = event.conflicts
    .flatMap((conflict) => {
      const number = judgeNumber.get(conflict.judgeId);
      const index = teamIndex.get(conflict.teamId);
      const team = index === undefined ? undefined : event.teams[index];
      if (number === undefined || index === undefined || !team) {
        return [];
      }
      return [{ conflict, number, index, teamName: team.name }];
    })
    .sort((a, b) => a.number - b.number || a.index - b.index)
    .map(({ conflict, number, teamName }) => ({
      judgeId: conflict.judgeId,
      judgeNumber: number,
      teamId: conflict.teamId,
      teamName,
      declaredBy: conflict.declaredBy,
    }));

  return {
    id: event.id,
    name: event.name,
    status: event.status,
    canEdit: canEditConflicts(event.status),
    judges,
    teams: event.teams.map((team) => ({ id: team.id, name: team.name })),
    conflicts,
  };
}
