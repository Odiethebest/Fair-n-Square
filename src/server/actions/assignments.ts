"use server";

import { notFound } from "next/navigation";
import {
  assignJudges as planAssignments,
  assignmentSeed,
  canAssignJudges,
  type AssignmentError,
} from "@/domain/assignment";
import { EVENT_STATUSES } from "@/domain/event-status";
import type { EventStatus } from "@/domain/rubric";
import { requireEventRole } from "@/server/auth";
import { db } from "@/server/db";
import type { AssignJudgesState } from "@/server/validation/assignment-form";

/** The statuses canAssignJudges allows, for the lock's WHERE clause. */
const ASSIGNABLE_STATUSES: EventStatus[] =
  EVENT_STATUSES.filter(canAssignJudges);

type Outcome =
  | { kind: "locked" }
  | { kind: "short"; errors: AssignmentError[] }
  | { kind: "added"; added: number };

/**
 * Gives every team of the event k judges (src/domain/assignment.ts) and
 * returns how many assignments it added. Organizers only, and only while
 * the event is DRAFT or JUDGING. Existing assignments stay put, so running
 * it again only fills gaps. If some team can't get k judges, every such
 * team comes back as not_enough_judges and nothing is written.
 */
export async function assignJudges(
  _prevState: AssignJudgesState,
  formData: FormData,
): Promise<AssignJudgesState> {
  const { eventId } = await requireEventRole(formData.get("eventId"), [
    "ORGANIZER",
  ]);

  const outcome = await db.$transaction(async (tx): Promise<Outcome> => {
    // Checks the status rule by writing the event row, which row-locks it
    // until commit (the pattern submitScores uses). A second run, or a
    // status change, waits for this one, then reads what it wrote; so two
    // runs at once can't each fill the same gap.
    const open = await tx.event.updateMany({
      where: { id: eventId, status: { in: ASSIGNABLE_STATUSES } },
      data: { updatedAt: new Date() },
    });
    if (open.count === 0) {
      return { kind: "locked" };
    }

    const event = await tx.event.findUniqueOrThrow({
      where: { id: eventId },
      select: {
        judgesPerTeam: true,
        // The foreign key proves only membership, so read JUDGE rows only.
        members: { where: { role: "JUDGE" }, select: { id: true } },
        teams: { select: { id: true } },
        conflicts: { select: { judgeId: true, teamId: true } },
        assignments: { select: { judgeId: true, teamId: true } },
      },
    });
    const plan = planAssignments({
      judgesPerTeam: event.judgesPerTeam,
      judgeIds: event.members.map((member) => member.id),
      teamIds: event.teams.map((team) => team.id),
      conflicts: event.conflicts,
      existing: event.assignments,
      seed: assignmentSeed(eventId),
    });
    if (!plan.ok) {
      return { kind: "short", errors: plan.errors };
    }

    await tx.assignment.createMany({
      data: plan.value.map((pair) => ({ eventId, ...pair })),
    });
    return { kind: "added", added: plan.value.length };
  });

  if (outcome.kind === "short") {
    return { errors: outcome.errors };
  }
  if (outcome.kind === "added") {
    return { errors: [], added: outcome.added };
  }

  const event = await db.event.findUnique({
    where: { id: eventId },
    select: { status: true },
  });
  if (!event) {
    // Deleted between the role check and the lock.
    notFound();
  }
  logLocked(eventId, event.status);
  return { errors: [{ code: "assignment_locked", path: [] }] };
}

/** Logs a run refused by the status rule, without the user. */
function logLocked(eventId: string, status: EventStatus): void {
  console.warn(JSON.stringify({ msg: "assignment_locked", eventId, status }));
}
