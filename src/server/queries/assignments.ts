import { notFound } from "next/navigation";
import { canAssignJudges } from "@/domain/assignment";
import type { EventStatus } from "@/domain/rubric";
import { requireEventRole } from "@/server/auth";
import { db } from "@/server/db";

/**
 * A judge as the organizer's assignments page shows them. There are no
 * names (no User table), so judges are numbered in the order they joined.
 */
export type AssignmentJudgeDto = {
  /** 1 for the judge who joined first. */
  number: number;
  /** True for the signed-in organizer's own judge membership. */
  isYou: boolean;
};

export type AssignmentsPageDto = {
  id: string;
  name: string;
  status: EventStatus;
  judgesPerTeam: number;
  /** True while the event is DRAFT or JUDGING (src/domain/assignment.ts). */
  canAssign: boolean;
  /** Every judge of the event, by number, with how many teams they have. */
  judges: (AssignmentJudgeDto & { load: number })[];
  /** In the order the teams were added; each team's judges by number. */
  teams: {
    id: string;
    name: string;
    judges: (AssignmentJudgeDto & { submitted: boolean })[];
  }[];
};

/** Oldest first; the ID breaks a tie so the order is always the same. */
const OLDEST_FIRST = [{ createdAt: "asc" as const }, { id: "asc" as const }];

/**
 * The organizer's assignments page: whether judges can be assigned now,
 * every judge with their load, and each team with its judges. Organizers
 * only. Judges appear by number; their Clerk user IDs never leave here.
 */
export async function getAssignmentsPage(
  eventId: unknown,
): Promise<AssignmentsPageDto> {
  const access = await requireEventRole(eventId, ["ORGANIZER"]);

  const event = await db.event.findUnique({
    where: { id: access.eventId },
    select: {
      id: true,
      name: true,
      status: true,
      judgesPerTeam: true,
      // The foreign key proves only membership, so read JUDGE rows only.
      members: {
        where: { role: "JUDGE" },
        orderBy: OLDEST_FIRST,
        select: { id: true, userId: true },
      },
      teams: {
        orderBy: OLDEST_FIRST,
        select: {
          id: true,
          name: true,
          assignments: { select: { judgeId: true, submittedAt: true } },
        },
      },
    },
  });
  if (!event) {
    // Deleted between the role check and this read.
    notFound();
  }

  const judgeById = new Map(
    event.members.map((member, index) => [
      member.id,
      { number: index + 1, isYou: member.userId === access.userId },
    ]),
  );
  const load = new Map<string, number>();
  const teams = event.teams.map((team) => ({
    id: team.id,
    name: team.name,
    judges: team.assignments
      .flatMap(({ judgeId, submittedAt }) => {
        const judge = judgeById.get(judgeId);
        if (!judge) {
          return [];
        }
        load.set(judgeId, (load.get(judgeId) ?? 0) + 1);
        return [{ ...judge, submitted: submittedAt !== null }];
      })
      .sort((a, b) => a.number - b.number),
  }));

  return {
    id: event.id,
    name: event.name,
    status: event.status,
    judgesPerTeam: event.judgesPerTeam,
    canAssign: canAssignJudges(event.status),
    judges: event.members.map((member, index) => ({
      number: index + 1,
      isYou: member.userId === access.userId,
      load: load.get(member.id) ?? 0,
    })),
    teams,
  };
}
