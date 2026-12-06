import { notFound } from "next/navigation";
import type { EventStatus } from "@/domain/rubric";
import {
  buildTeamResults,
  canTeamSeeResults,
  safeDemoUrl,
  type TeamResults,
} from "@/domain/team-results";
import { requireEventRole } from "@/server/auth";
import { db } from "@/server/db";

/** The team page: the caller's own team, and results once released. */
export type TeamPageDto = {
  eventId: string;
  eventName: string;
  status: EventStatus;
  team: {
    id: string;
    name: string;
    description: string | null;
    tableNumber: string | null;
    /** Only an http or https URL; any other value is dropped. */
    demoUrl: string | null;
  };
  /** Null until the event is RELEASED. Never carries a judge field. */
  results: TeamResults | null;
};

/**
 * The caller's own team in one event, and once the event is RELEASED, the
 * ranking plus the team's per-criterion averages and comments. Team members
 * only. The team comes from the caller's TEAM membership, never from the
 * client. Before release no assignment or score is read at all.
 */
export async function getTeamPage(eventId: unknown): Promise<TeamPageDto> {
  const access = await requireEventRole(eventId, ["TEAM"]);

  // At most one TEAM membership per user and event, and its team is set
  // (a database CHECK).
  const membership = await db.eventMember.findFirst({
    where: { eventId: access.eventId, userId: access.userId, role: "TEAM" },
    select: {
      event: { select: { id: true, name: true, status: true } },
      team: {
        select: {
          id: true,
          name: true,
          description: true,
          tableNumber: true,
          demoUrl: true,
        },
      },
    },
  });
  if (!membership?.team) {
    // Removed between the role check and this read.
    notFound();
  }

  const { event, team } = membership;
  const page: TeamPageDto = {
    eventId: event.id,
    eventName: event.name,
    status: event.status,
    team: {
      id: team.id,
      name: team.name,
      description: team.description,
      tableNumber: team.tableNumber,
      demoUrl: safeDemoUrl(team.demoUrl),
    },
    results: null,
  };
  if (!canTeamSeeResults(event.status)) {
    return page;
  }

  const [teams, criteria, assignments] = await Promise.all([
    db.team.findMany({
      where: { eventId: event.id },
      select: { id: true, name: true },
    }),
    db.criterion.findMany({
      where: { eventId: event.id },
      orderBy: { position: "asc" },
      select: { id: true, name: true, weight: true },
    }),
    db.assignment.findMany({
      where: { eventId: event.id },
      orderBy: [{ submittedAt: "asc" }, { id: "asc" }],
      select: {
        judgeId: true,
        teamId: true,
        submittedAt: true,
        comment: true,
        scores: { select: { criterionId: true, value: true } },
      },
    }),
  ]);

  return {
    ...page,
    results: buildTeamResults({
      teamId: team.id,
      teams,
      criteria,
      // judgeId is only for normalizing; buildTeamResults never returns it.
      assignments: assignments.map((a) => ({
        judgeId: a.judgeId,
        teamId: a.teamId,
        submitted: a.submittedAt !== null,
        comment: a.comment,
        scores: a.scores,
      })),
    }),
  };
}
