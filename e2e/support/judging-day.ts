import type { PrismaClient } from "@/generated/prisma";
import {
  createAssignment,
  createEvent,
  createMember,
  createTeam,
} from "../../tests/factories";
import { deleteEvent } from "./release-day";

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

/**
 * Creates the event with `judgeUserId` as its judge. If a later write fails,
 * it deletes the event before rethrowing, because the caller never gets the
 * ID to clean up with.
 */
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
  try {
    return await fillJudgingDay(db, event.id, judgeUserId);
  } catch (error) {
    await deleteEvent(db, event.id);
    throw error;
  }
}

async function fillJudgingDay(
  db: PrismaClient,
  eventId: string,
  judgeUserId: string,
): Promise<JudgingDay> {
  await createMember(db, {
    eventId,
    role: "ORGANIZER",
    userId: "user_e2e_organizer_judging_day",
  });
  const judge = await createMember(db, {
    eventId,
    role: "JUDGE",
    userId: judgeUserId,
  });

  const teamIds = new Map<string, string>();
  for (const name of [SCORED_TEAM, UNSCORED_TEAM]) {
    const team = await createTeam(db, { eventId, name });
    await createAssignment(db, {
      eventId,
      judgeId: judge.id,
      teamId: team.id,
    });
    teamIds.set(name, team.id);
  }

  const scoredTeamId = teamIds.get(SCORED_TEAM);
  if (scoredTeamId === undefined) {
    throw new Error(`judging-day: no team "${SCORED_TEAM}"`);
  }
  return { eventId, judgeId: judge.id, scoredTeamId };
}
