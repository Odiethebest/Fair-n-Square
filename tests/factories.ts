/**
 * Test data factories for integration tests. Each takes the Prisma client
 * first, fills every required field with a valid default, and accepts
 * overrides. Names and user IDs come from a counter, so several rows of the
 * same kind can live in one event without breaking a unique constraint.
 */
import type { EventRole } from "@/domain/event-access";
import {
  DEFAULT_JUDGES_PER_TEAM,
  DEFAULT_SCALE_MAX,
  DEFAULT_SCALE_MIN,
  TOTAL_WEIGHT,
  type CriterionInput,
  type EventStatus,
} from "@/domain/rubric";
import type { PrismaClient } from "@/generated/prisma";

let counter = 0;

function next(): number {
  counter += 1;
  return counter;
}

/** Two criteria, weighted 60 and 40, so the weights sum to TOTAL_WEIGHT. */
const DEFAULT_CRITERIA: CriterionInput[] = [
  { name: "Impact", weight: 60 },
  { name: "Execution", weight: TOTAL_WEIGHT - 60 },
];

export type EventOverrides = {
  name?: string;
  status?: EventStatus;
  judgesPerTeam?: number;
  scaleMin?: number;
  scaleMax?: number;
  /** Stored in this order, with `position` starting at 0. */
  criteria?: CriterionInput[];
};

export async function createEvent(
  db: PrismaClient,
  overrides: EventOverrides = {},
) {
  const criteria = overrides.criteria ?? DEFAULT_CRITERIA;
  return db.event.create({
    data: {
      name: overrides.name ?? `Event ${next()}`,
      status: overrides.status ?? "DRAFT",
      judgesPerTeam: overrides.judgesPerTeam ?? DEFAULT_JUDGES_PER_TEAM,
      scaleMin: overrides.scaleMin ?? DEFAULT_SCALE_MIN,
      scaleMax: overrides.scaleMax ?? DEFAULT_SCALE_MAX,
      criteria: {
        create: criteria.map((criterion, position) => ({
          name: criterion.name,
          weight: criterion.weight,
          position,
        })),
      },
    },
    include: { criteria: { orderBy: { position: "asc" } } },
  });
}

export type TeamInput = {
  eventId: string;
  name?: string;
  description?: string;
  tableNumber?: string;
  demoUrl?: string;
};

export async function createTeam(db: PrismaClient, input: TeamInput) {
  return db.team.create({
    data: {
      eventId: input.eventId,
      name: input.name ?? `Team ${next()}`,
      description: input.description,
      tableNumber: input.tableNumber,
      demoUrl: input.demoUrl,
    },
  });
}

/** A TEAM member needs its team; the other roles have none. */
export type MemberInput =
  | {
      eventId: string;
      role: Exclude<EventRole, "TEAM">;
      userId?: string;
    }
  | { eventId: string; role: "TEAM"; teamId: string; userId?: string };

export async function createMember(db: PrismaClient, input: MemberInput) {
  return db.eventMember.create({
    data: {
      eventId: input.eventId,
      userId: input.userId ?? `user_factory_${next()}`,
      role: input.role,
      teamId: input.role === "TEAM" ? input.teamId : null,
    },
  });
}

export type AssignmentInput = {
  eventId: string;
  /** The judge's EventMember id, not a Clerk user ID. */
  judgeId: string;
  teamId: string;
  comment?: string;
  submittedAt?: Date;
};

export async function createAssignment(
  db: PrismaClient,
  input: AssignmentInput,
) {
  await requireJudge(db, input.eventId, input.judgeId);
  return db.assignment.create({
    data: {
      eventId: input.eventId,
      judgeId: input.judgeId,
      teamId: input.teamId,
      comment: input.comment,
      submittedAt: input.submittedAt,
    },
  });
}

export type ConflictInput = {
  eventId: string;
  /** The judge's EventMember id, not a Clerk user ID. */
  judgeId: string;
  teamId: string;
  declaredBy?: "JUDGE" | "ORGANIZER";
};

export async function createConflict(db: PrismaClient, input: ConflictInput) {
  await requireJudge(db, input.eventId, input.judgeId);
  return db.conflict.create({
    data: {
      eventId: input.eventId,
      judgeId: input.judgeId,
      teamId: input.teamId,
      declaredBy: input.declaredBy ?? "JUDGE",
    },
  });
}

/**
 * The foreign key proves only that judgeId is a member of the same event, so
 * the factories check the role the way server code must (see CLAUDE.md).
 */
async function requireJudge(
  db: PrismaClient,
  eventId: string,
  judgeId: string,
): Promise<void> {
  const judge = await db.eventMember.findFirst({
    where: { id: judgeId, eventId, role: "JUDGE" },
    select: { id: true },
  });
  if (judge === null) {
    throw new Error(
      `Factory: member ${judgeId} is not a JUDGE in event ${eventId}`,
    );
  }
}
