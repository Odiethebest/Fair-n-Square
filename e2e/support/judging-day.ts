import type { PrismaClient } from "@/generated/prisma";
import {
  createAssignment,
  createEvent,
  createMember,
  createTeam,
} from "../../tests/factories";

/**
 * A JUDGING event for the judge's path (#62). The signed-in test user is its
 * only judge, in the JUDGE role only (roles are per event); the organizer is a
 * made-up user ID. Two teams are assigned to the judge and nothing is
 * submitted yet, so the test can score one and check that only that one turns
 * "Submitted". Three criteria, so "fills in every criterion" means more than
 * the factories' two.
 */
export const SCORED_TEAM = "Aurora";
export const UNSCORED_TEAM = "Beacon";

export const CRITERIA = [
  { name: "Impact", weight: 50 },
  { name: "Execution", weight: 30 },
  { name: "Presentation", weight: 20 },
] as const;

export type JudgingDay = {
  eventId: string;
  /** The judge's EventMember id. */
  judgeId: string;
  scoredTeamId: string;
};

/** Creates the event with `judgeUserId` as its judge. */
export async function createJudgingDay(
  db: PrismaClient,
  judgeUserId: string,
): Promise<JudgingDay> {
  const event = await createEvent(db, {
    name: "E2E Judging Day",
    status: "JUDGING",
    judgesPerTeam: 1,
    criteria: CRITERIA.map((c) => ({ ...c })),
  });
  await createMember(db, {
    eventId: event.id,
    role: "ORGANIZER",
    userId: "user_e2e_organizer_judging_day",
  });
  const judge = await createMember(db, {
    eventId: event.id,
    role: "JUDGE",
    userId: judgeUserId,
  });

  const teamIds = new Map<string, string>();
  for (const name of [SCORED_TEAM, UNSCORED_TEAM]) {
    const team = await createTeam(db, { eventId: event.id, name });
    await createAssignment(db, {
      eventId: event.id,
      judgeId: judge.id,
      teamId: team.id,
    });
    teamIds.set(name, team.id);
  }

  const scoredTeamId = teamIds.get(SCORED_TEAM);
  if (scoredTeamId === undefined) {
    throw new Error(`judging-day: no team "${SCORED_TEAM}"`);
  }
  return { eventId: event.id, judgeId: judge.id, scoredTeamId };
}
