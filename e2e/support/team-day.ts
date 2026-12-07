import type { PrismaClient } from "@/generated/prisma";
import {
  createAssignment,
  createEvent,
  createMember,
  createTeam,
} from "../../tests/factories";
import { deleteEvent } from "./release-day";

/**
 * An event for the team's path (#128). The signed-in test user is the only
 * member of Comet, in the TEAM role only. The organizer and the two judges are
 * made-up user IDs. The factories' rubric is Impact 60 / Execution 40.
 *
 * - Lenient judge: Aurora 10, Beacon 8, so z = +1 and −1; Echo unsubmitted.
 * - Strict judge: Comet 4 (Impact 2, Execution 7), Delta 2, so z = +1 and −1.
 *
 * Normalized ranking: 1 Aurora, 2 Comet, 3 Beacon, 4 Delta (equal team scores
 * go to the higher mean weighted score), then Echo unranked. By raw mean,
 * Beacon (8) would come before Comet (4): rows 2 and 3 are where the two
 * orders disagree, and Comet is one of them.
 */
export const OWN_TEAM = "Comet";

export const RANKED_ROWS = [
  { rank: "#1", team: "Aurora" },
  { rank: "#2", team: "Comet" },
  { rank: "#3", team: "Beacon" },
  { rank: "#4", team: "Delta" },
  { rank: "Unranked", team: "Echo" },
] as const;

/** Comet's averages, one judge, as the page formats them. */
export const OWN_AVERAGES = { Impact: "2", Execution: "7" } as const;

const REVIEWS = [
  {
    judge: "lenient",
    team: "Aurora",
    impact: 10,
    execution: 10,
    comment: "Aurora: polished demo.",
  },
  {
    judge: "lenient",
    team: "Beacon",
    impact: 8,
    execution: 8,
    comment: "Beacon: clear pitch.",
  },
  {
    judge: "strict",
    team: "Comet",
    impact: 2,
    execution: 7,
    comment: "Comet: strong idea, rough execution.",
  },
  {
    judge: "strict",
    team: "Delta",
    impact: 2,
    execution: 2,
    comment: "Delta: needs a working demo.",
  },
  {
    judge: "lenient",
    team: "Echo",
    impact: null,
    execution: null,
    comment: null,
  },
] as const;

export const OWN_COMMENT = "Comet: strong idea, rough execution.";
export const OTHER_COMMENTS = REVIEWS.filter(
  (r) => r.team !== OWN_TEAM && r.comment !== null,
).map((r) => r.comment as string);

export type TeamDay = {
  eventId: string;
  /** Every judge's Clerk-style user ID and EventMember ID. */
  judgeIds: string[];
};

/**
 * Creates the event in `status` with `teamUserId` as Comet's only member. If a
 * later write fails, it deletes the event before rethrowing.
 */
export async function createTeamDay(
  db: PrismaClient,
  teamUserId: string,
  status: "RELEASED" | "CLOSED",
): Promise<TeamDay> {
  const event = await createEvent(db, {
    name: "E2E Team Day",
    status,
    judgesPerTeam: 1,
  });
  try {
    return await fillTeamDay(db, event, teamUserId);
  } catch (error) {
    await deleteEvent(db, event.id);
    throw error;
  }
}

async function fillTeamDay(
  db: PrismaClient,
  event: { id: string; criteria: { id: string; name: string }[] },
  teamUserId: string,
): Promise<TeamDay> {
  const eventId = event.id;
  await createMember(db, {
    eventId,
    role: "ORGANIZER",
    userId: "user_e2e_organizer_team_day",
  });

  const judges = new Map<string, { userId: string; memberId: string }>();
  for (const name of ["lenient", "strict"]) {
    const userId = `user_e2e_judge_team_day_${name}`;
    const member = await createMember(db, { eventId, role: "JUDGE", userId });
    judges.set(name, { userId, memberId: member.id });
  }

  const criterionId = (name: string) => {
    const criterion = event.criteria.find((c) => c.name === name);
    if (criterion === undefined) {
      throw new Error(`team-day: no criterion "${name}"`);
    }
    return criterion.id;
  };

  for (const review of REVIEWS) {
    const team = await createTeam(db, { eventId, name: review.team });
    if (review.team === OWN_TEAM) {
      await createMember(db, {
        eventId,
        role: "TEAM",
        teamId: team.id,
        userId: teamUserId,
      });
    }
    const judge = judges.get(review.judge);
    if (judge === undefined) {
      throw new Error(`team-day: no judge "${review.judge}"`);
    }
    const assignment = await createAssignment(db, {
      eventId,
      judgeId: judge.memberId,
      teamId: team.id,
      submittedAt: review.impact === null ? undefined : new Date(),
      comment: review.comment ?? undefined,
    });
    if (review.impact === null || review.execution === null) continue;
    await db.score.createMany({
      data: [
        {
          assignmentId: assignment.id,
          criterionId: criterionId("Impact"),
          value: review.impact,
        },
        {
          assignmentId: assignment.id,
          criterionId: criterionId("Execution"),
          value: review.execution,
        },
      ],
    });
  }

  return {
    eventId,
    judgeIds: [...judges.values()].flatMap((j) => [j.userId, j.memberId]),
  };
}
