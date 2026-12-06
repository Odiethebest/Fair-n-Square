import { notFound } from "next/navigation";
import { z } from "zod";
import { canEditSubmission } from "@/domain/judging";
import type { EventStatus } from "@/domain/rubric";
import { requireEventRole } from "@/server/auth";
import { db } from "@/server/db";

/** One of the judge's assigned teams, for the list page. */
export type JudgeTeamDto = {
  teamId: string;
  name: string;
  tableNumber: string | null;
  submitted: boolean;
};

export type JudgeAssignmentsDto = {
  eventId: string;
  eventName: string;
  status: EventStatus;
  /** True while the event is JUDGING (src/domain/judging.ts). */
  canEdit: boolean;
  /** Only this judge's assigned teams, by name. */
  teams: JudgeTeamDto[];
};

export type ScoringFormDto = {
  eventId: string;
  eventName: string;
  status: EventStatus;
  canEdit: boolean;
  scaleMin: number;
  scaleMax: number;
  team: {
    id: string;
    name: string;
    tableNumber: string | null;
    description: string | null;
  };
  /** In the order the organizer entered them. */
  criteria: { id: string; name: string; weight: number }[];
  /** This judge's saved scores, by criterion ID. Never another judge's. */
  scores: Record<string, number>;
  comment: string | null;
  submittedAt: Date | null;
};

const teamIdSchema = z.cuid();

/**
 * The judge's assigned teams in one event, by name, each marked submitted or
 * not. Judges only. Another judge's assignments are never included: the
 * filter is this user's JUDGE membership.
 */
export async function getJudgeAssignments(
  eventId: unknown,
): Promise<JudgeAssignmentsDto> {
  const access = await requireEventRole(eventId, ["JUDGE"]);

  const event = await db.event.findUnique({
    where: { id: access.eventId },
    select: {
      id: true,
      name: true,
      status: true,
      assignments: {
        where: { judge: { userId: access.userId, role: "JUDGE" } },
        orderBy: [{ team: { name: "asc" } }, { id: "asc" }],
        select: {
          submittedAt: true,
          team: { select: { id: true, name: true, tableNumber: true } },
        },
      },
    },
  });
  if (!event) {
    // Deleted between the role check and this read.
    notFound();
  }

  return {
    eventId: event.id,
    eventName: event.name,
    status: event.status,
    canEdit: canEditSubmission(event.status),
    teams: event.assignments.map((assignment) => ({
      teamId: assignment.team.id,
      name: assignment.team.name,
      tableNumber: assignment.team.tableNumber,
      submitted: assignment.submittedAt !== null,
    })),
  };
}

/**
 * The scoring form for one of the judge's assigned teams: the team, the
 * rubric, the scale, and this judge's own saved submission. Judges only. A
 * team that isn't assigned to this judge gets the same 404 as one that
 * doesn't exist, so judges can't probe other teams.
 */
export async function getScoringForm(
  eventId: unknown,
  teamId: unknown,
): Promise<ScoringFormDto> {
  const access = await requireEventRole(eventId, ["JUDGE"]);

  const parsedTeamId = teamIdSchema.safeParse(teamId);
  if (!parsedTeamId.success) {
    notFound();
  }

  const assignment = await db.assignment.findFirst({
    where: {
      eventId: access.eventId,
      teamId: parsedTeamId.data,
      judge: { userId: access.userId, role: "JUDGE" },
    },
    select: {
      comment: true,
      submittedAt: true,
      scores: { select: { criterionId: true, value: true } },
      team: {
        select: { id: true, name: true, tableNumber: true, description: true },
      },
      event: {
        select: {
          id: true,
          name: true,
          status: true,
          scaleMin: true,
          scaleMax: true,
          criteria: {
            orderBy: { position: "asc" },
            select: { id: true, name: true, weight: true },
          },
        },
      },
    },
  });
  if (!assignment) {
    notFound();
  }

  const { event, team } = assignment;
  return {
    eventId: event.id,
    eventName: event.name,
    status: event.status,
    canEdit: canEditSubmission(event.status),
    scaleMin: event.scaleMin,
    scaleMax: event.scaleMax,
    team: {
      id: team.id,
      name: team.name,
      tableNumber: team.tableNumber,
      description: team.description,
    },
    criteria: event.criteria.map((c) => ({
      id: c.id,
      name: c.name,
      weight: c.weight,
    })),
    scores: Object.fromEntries(
      assignment.scores.map((s) => [s.criterionId, s.value]),
    ),
    comment: assignment.comment,
    submittedAt: assignment.submittedAt,
  };
}
