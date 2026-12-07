import { notFound } from "next/navigation";
import { buildProgressBoard, type ProgressBoard } from "@/domain/progress";
import type { EventStatus } from "@/domain/rubric";
import { requireEventRole } from "@/server/auth";
import { db } from "@/server/db";

export type ProgressBoardDto = {
  id: string;
  name: string;
  status: EventStatus;
  judgesPerTeam: number;
} & ProgressBoard;

/** Oldest first; the ID breaks a tie. The same order as the assignments page. */
const OLDEST_FIRST = [{ createdAt: "asc" as const }, { id: "asc" as const }];

/**
 * The organizer's progress board: submissions per team and per judge, with
 * anomaly flags. Organizers only, checked before anything is read. Judges
 * appear by number, numbered as on the assignments page; their membership
 * and Clerk IDs never leave here.
 */
export async function getProgressBoard(
  eventId: unknown,
): Promise<ProgressBoardDto> {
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
      // The foreign key proves only membership, so read JUDGE rows only.
      members: {
        where: { role: "JUDGE" },
        orderBy: OLDEST_FIRST,
        select: { id: true },
      },
      teams: { orderBy: OLDEST_FIRST, select: { id: true, name: true } },
      criteria: { select: { id: true, weight: true } },
      assignments: {
        select: {
          judgeId: true,
          teamId: true,
          submittedAt: true,
          scores: { select: { criterionId: true, value: true } },
        },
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
    ...buildProgressBoard({
      teams: event.teams,
      judges: event.members,
      criteria: event.criteria,
      assignments: event.assignments.map((a) => ({
        judgeId: a.judgeId,
        teamId: a.teamId,
        submitted: a.submittedAt !== null,
        scores: a.scores,
      })),
      scale: { scaleMin: event.scaleMin, scaleMax: event.scaleMax },
    }),
  };
}
