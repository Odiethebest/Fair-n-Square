import { notFound } from "next/navigation";
import {
  buildEventRanking,
  type EventRankingRow,
} from "@/domain/event-ranking";
import { nextStatuses } from "@/domain/event-status";
import type { EventStatus } from "@/domain/rubric";
import { requireEventRole } from "@/server/auth";
import { db } from "@/server/db";

export type ResultsPageDto = {
  id: string;
  name: string;
  status: EventStatus;
  scaleMin: number;
  scaleMax: number;
  /** True when the event can move to RELEASED now (that is, it is CLOSED). */
  canRelease: boolean;
  /** Every team, ranked first, by src/domain/event-ranking.ts. No judge IDs. */
  rows: EventRankingRow[];
};

/**
 * The organizer's results page: every team ranked by the scoring rules,
 * and whether the results can be released now. Organizers only, in every
 * status: before RELEASED nobody else may read the ranking, and after it
 * teams read their results on their own page (src/server/queries/team-results.ts).
 * Judge IDs are read only to normalize and never leave here.
 */
export async function getResultsPage(
  eventId: unknown,
): Promise<ResultsPageDto> {
  const access = await requireEventRole(eventId, ["ORGANIZER"]);

  const event = await db.event.findUnique({
    where: { id: access.eventId },
    select: {
      id: true,
      name: true,
      status: true,
      scaleMin: true,
      scaleMax: true,
      teams: { select: { id: true, name: true } },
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
    scaleMin: event.scaleMin,
    scaleMax: event.scaleMax,
    canRelease: nextStatuses(event.status).includes("RELEASED"),
    rows: buildEventRanking({
      teams: event.teams,
      criteria: event.criteria,
      assignments: event.assignments.map((a) => ({
        judgeId: a.judgeId,
        teamId: a.teamId,
        submitted: a.submittedAt !== null,
        scores: a.scores,
      })),
    }),
  };
}
