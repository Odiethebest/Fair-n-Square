import type { PrismaClient } from "@/generated/prisma";
import {
  createAssignment,
  createEvent,
  createMember,
  createTeam,
} from "../../tests/factories";

/**
 * A CLOSED event for the organizer path (#61): two judges on one 1–10 scale,
 * one lenient and one strict. Each submitted review gives the same score on
 * both criteria (the factories' 60/40 rubric), so its weighted score is that
 * score exactly.
 *
 * - Lenient judge: Aurora 10, Beacon 8, so z = +1 and −1.
 * - Strict judge: Comet 4, Delta 2, so z = +1 and −1.
 * - Echo is assigned to the lenient judge, who hasn't submitted: unranked.
 *
 * Normalized ranking: 1 Aurora, 2 Comet, 3 Beacon, 4 Delta (equal team
 * scores go to the higher mean weighted score), then Echo. By raw mean,
 * Beacon (8) would come before Comet (4), so a page that sorted by raw mean
 * fails the test.
 */
export const RANKED_ROWS = [
  { rank: "1", team: "Aurora" },
  { rank: "2", team: "Comet" },
  { rank: "3", team: "Beacon" },
  { rank: "4", team: "Delta" },
  { rank: "Unranked", team: "Echo" },
] as const;

const REVIEWS = [
  { judge: "lenient", team: "Aurora", score: 10 },
  { judge: "lenient", team: "Beacon", score: 8 },
  { judge: "strict", team: "Comet", score: 4 },
  { judge: "strict", team: "Delta", score: 2 },
  { judge: "lenient", team: "Echo", score: null },
] as const;

/** Creates the event with `organizerUserId` as its organizer; returns its ID. */
export async function createReleaseDay(
  db: PrismaClient,
  organizerUserId: string,
): Promise<string> {
  const event = await createEvent(db, {
    name: "E2E Release Day",
    status: "CLOSED",
    judgesPerTeam: 1,
  });
  await createMember(db, {
    eventId: event.id,
    role: "ORGANIZER",
    userId: organizerUserId,
  });

  const judgeIds = new Map<string, string>();
  for (const judge of ["lenient", "strict"]) {
    const member = await createMember(db, {
      eventId: event.id,
      role: "JUDGE",
      userId: `user_e2e_judge_${judge}`,
    });
    judgeIds.set(judge, member.id);
  }

  for (const review of REVIEWS) {
    const team = await createTeam(db, { eventId: event.id, name: review.team });
    const assignment = await createAssignment(db, {
      eventId: event.id,
      judgeId: lookup(judgeIds, review.judge),
      teamId: team.id,
      submittedAt: review.score === null ? undefined : new Date(),
      comment: review.score === null ? undefined : "E2E review.",
    });
    if (review.score === null) continue;
    for (const criterion of event.criteria) {
      await db.score.create({
        data: {
          assignmentId: assignment.id,
          criterionId: criterion.id,
          value: review.score,
        },
      });
    }
  }
  return event.id;
}

/** Deletes the event and, by cascade, every row under it. */
export async function deleteEvent(
  db: PrismaClient,
  eventId: string,
): Promise<void> {
  await db.event.deleteMany({ where: { id: eventId } });
}

function lookup(ids: ReadonlyMap<string, string>, key: string): string {
  const id = ids.get(key);
  if (id === undefined) {
    throw new Error(`release-day: no judge "${key}"`);
  }
  return id;
}
