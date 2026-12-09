"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import {
  canEditConflicts,
  planConflictDeclaration,
  type ConflictError,
  type ConflictSource,
} from "@/domain/conflicts";
import type { EventRole } from "@/domain/event-access";
import { EVENT_STATUSES } from "@/domain/event-status";
import type { EventStatus } from "@/domain/rubric";
import type { Prisma } from "@/generated/prisma";
import { logDenial, requireEventRole } from "@/server/auth";
import { db } from "@/server/db";
import { isUniqueViolation } from "@/server/prisma-errors";
import {
  parseJudgeConflictForm,
  parseOrganizerConflictForm,
  type ConflictFormState,
} from "@/server/validation/conflict-form";

/** The statuses canEditConflicts allows, for the lock's WHERE clause. */
const EDITABLE_STATUSES: EventStatus[] =
  EVENT_STATUSES.filter(canEditConflicts);

/** A judge (their JUDGE EventMember ID) and a team, both in the event. */
type Pair = { judgeId: string; teamId: string };

type Outcome =
  | { kind: "locked" }
  | { kind: "refused"; errors: ConflictError[] }
  | { kind: "saved"; assignmentRemoved: boolean };

/**
 * A judge declares a conflict with one of the event's teams. Judges only,
 * and only for themselves: the judge is the caller's JUDGE membership, never
 * an ID from the client. See declare() for what happens to an assignment.
 */
export async function declareOwnConflict(
  _prevState: ConflictFormState,
  formData: FormData,
): Promise<ConflictFormState> {
  const { userId, eventId } = await requireEventRole(formData.get("eventId"), [
    "JUDGE",
  ]);

  const form = parseJudgeConflictForm(formData);
  if (!form.ok) {
    return { errors: [{ code: form.error, path: [] }] };
  }

  // At most one JUDGE membership per user and event (a unique index).
  const judge = await db.eventMember.findFirst({
    where: { eventId, userId, role: "JUDGE" },
    select: { id: true },
  });
  if (!judge) {
    // Removed between the role check and this read.
    notFound();
  }
  await requireTeam(eventId, form.value.teamId, ["JUDGE"]);

  return declare(
    eventId,
    { judgeId: judge.id, teamId: form.value.teamId },
    "JUDGE",
  );
}

/**
 * An organizer declares a conflict for any judge–team pair of their event.
 * Organizers only. A judge ID that isn't a JUDGE member of this event, or a
 * team of another event, is the same 404 as a missing one.
 */
export async function declareConflict(
  _prevState: ConflictFormState,
  formData: FormData,
): Promise<ConflictFormState> {
  const { eventId } = await requireEventRole(formData.get("eventId"), [
    "ORGANIZER",
  ]);

  const form = parseOrganizerConflictForm(formData);
  if (!form.ok) {
    return { errors: [{ code: form.error, path: [] }] };
  }
  await requirePair(eventId, form.value, ["ORGANIZER"]);

  return declare(eventId, form.value, "ORGANIZER");
}

/**
 * An organizer removes the conflict of a judge–team pair of their event,
 * whoever declared it. Organizers only, while the event is DRAFT or
 * JUDGING. Removing a pair with no conflict succeeds and changes nothing; a
 * removed assignment isn't brought back, but a later run may assign the pair.
 */
export async function removeConflict(
  _prevState: ConflictFormState,
  formData: FormData,
): Promise<ConflictFormState> {
  const { eventId } = await requireEventRole(formData.get("eventId"), [
    "ORGANIZER",
  ]);

  const form = parseOrganizerConflictForm(formData);
  if (!form.ok) {
    return { errors: [{ code: form.error, path: [] }] };
  }
  await requirePair(eventId, form.value, ["ORGANIZER"]);

  const removed = await db.$transaction(async (tx) => {
    if (!(await lockIfEditable(tx, eventId))) {
      return false;
    }
    await tx.conflict.deleteMany({ where: { eventId, ...form.value } });
    return true;
  });
  if (!removed) {
    return locked(eventId);
  }

  revalidateConflictPages(eventId);
  return { errors: [], saved: true };
}

/**
 * Declares the pair's conflict in one transaction (src/domain/conflicts.ts):
 * nothing if it already exists; refused if the judge has submitted the
 * team; otherwise the conflict is created and an unsubmitted assignment for
 * the pair deleted, both or neither.
 *
 * The transaction first writes the event row, which row-locks it until
 * commit, as assignJudges and submitScores do. So a declaration, an
 * assignment run, and a score submission for the event never interleave: a
 * submission in progress is seen as submitted, and a run never assigns a
 * pair while it is being conflicted.
 */
async function declare(
  eventId: string,
  pair: Pair,
  declaredBy: ConflictSource,
): Promise<ConflictFormState> {
  let outcome: Outcome;
  try {
    outcome = await db.$transaction(async (tx): Promise<Outcome> => {
      if (!(await lockIfEditable(tx, eventId))) {
        return { kind: "locked" };
      }
      const existing = await tx.conflict.findUnique({
        where: { eventId_judgeId_teamId: { eventId, ...pair } },
        select: { id: true },
      });
      const assignment = await tx.assignment.findUnique({
        where: { eventId_judgeId_teamId: { eventId, ...pair } },
        select: { submittedAt: true },
      });
      const plan = planConflictDeclaration({
        alreadyDeclared: existing !== null,
        assignment: assignment && {
          submitted: assignment.submittedAt !== null,
        },
      });
      if (!plan.ok) {
        return { kind: "refused", errors: plan.errors };
      }
      if (plan.value.removeAssignment) {
        // Scores are written only on submit, so this deletes none.
        await tx.assignment.deleteMany({
          where: { eventId, ...pair, submittedAt: null },
        });
      }
      if (plan.value.createConflict) {
        await tx.conflict.create({ data: { eventId, ...pair, declaredBy } });
      }
      return {
        kind: "saved",
        assignmentRemoved: plan.value.removeAssignment,
      };
    });
  } catch (error) {
    if (!isUniqueViolation(error)) {
      throw error;
    }
    // A writer that skips the event lock committed this pair's conflict
    // first. The transaction rolled back, assignment delete included, and
    // the pair is declared: the same as declaring it twice.
    outcome = { kind: "saved", assignmentRemoved: false };
  }

  if (outcome.kind === "locked") {
    return locked(eventId);
  }
  if (outcome.kind === "refused") {
    return { errors: outcome.errors };
  }
  revalidateConflictPages(eventId);
  return {
    errors: [],
    saved: true,
    assignmentRemoved: outcome.assignmentRemoved,
  };
}

/**
 * Checks the status rule by writing the event row (only updatedAt moves),
 * which row-locks it until the transaction ends. False if the event's
 * status doesn't allow changing conflicts.
 */
async function lockIfEditable(
  tx: Prisma.TransactionClient,
  eventId: string,
): Promise<boolean> {
  const open = await tx.event.updateMany({
    where: { id: eventId, status: { in: EDITABLE_STATUSES } },
    data: { updatedAt: new Date() },
  });
  return open.count > 0;
}

/** The judge must be a JUDGE member of the event, and the team its own. */
async function requirePair(
  eventId: string,
  pair: Pair,
  required: readonly EventRole[],
): Promise<void> {
  // The foreign key would prove only membership, so check the role here.
  const judge = await db.eventMember.findFirst({
    where: { id: pair.judgeId, eventId, role: "JUDGE" },
    select: { id: true },
  });
  if (!judge) {
    logDenial({ reason: "judge_not_in_event", eventId, required });
    notFound();
  }
  await requireTeam(eventId, pair.teamId, required);
}

/**
 * A team ID from the client must name a team of this event. `required` is
 * the roles of the calling action, for the denial log.
 */
async function requireTeam(
  eventId: string,
  teamId: string,
  required: readonly EventRole[],
): Promise<void> {
  const team = await db.team.findFirst({
    where: { id: teamId, eventId },
    select: { id: true },
  });
  if (!team) {
    logDenial({ reason: "team_not_in_event", eventId, required });
    notFound();
  }
}

/** Logs a change refused by the status rule, without the user, and says so. */
async function locked(eventId: string): Promise<ConflictFormState> {
  const event = await db.event.findUnique({
    where: { id: eventId },
    select: { status: true },
  });
  if (!event) {
    // Deleted between the role check and the lock.
    notFound();
  }
  console.warn(
    JSON.stringify({ msg: "conflicts_locked", eventId, status: event.status }),
  );
  return { errors: [{ code: "conflicts_locked", path: [] }] };
}

function revalidateConflictPages(eventId: string): void {
  revalidatePath(`/events/${eventId}/judge`);
  revalidatePath(`/events/${eventId}/judge/conflicts`);
  revalidatePath(`/events/${eventId}/manage/conflicts`);
  revalidatePath(`/events/${eventId}/manage/assignments`);
}
