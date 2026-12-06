"use server";

import { notFound, redirect } from "next/navigation";
import { canEditSubmission, validateScoreSubmission } from "@/domain/judging";
import type { EventStatus } from "@/domain/rubric";
import { requireEventRole } from "@/server/auth";
import { db } from "@/server/db";
import {
  parseScoreForm,
  type SubmitScoresState,
} from "@/server/validation/score-form";

/**
 * Saves the judge's scores and comment for one of their assigned teams and
 * marks it submitted, then redirects to the judge's list. Judges only, and
 * only while the event is JUDGING (src/domain/judging.ts). Submitting again
 * replaces the scores, the comment, and the submission time. A team that
 * isn't assigned to this judge is the same 404 as one that doesn't exist.
 * Failures come back as error codes with what was typed, and save nothing.
 */
export async function submitScores(
  _prevState: SubmitScoresState,
  formData: FormData,
): Promise<SubmitScoresState> {
  const { userId, eventId } = await requireEventRole(formData.get("eventId"), [
    "JUDGE",
  ]);

  const form = parseScoreForm(formData);
  if (!form.ok) {
    return { errors: [{ code: form.error, path: [] }] };
  }

  // The client's teamId only selects among this judge's own assignments.
  const assignment = await db.assignment.findFirst({
    where: {
      eventId,
      teamId: form.value.teamId,
      judge: { userId, role: "JUDGE" },
    },
    select: {
      id: true,
      event: {
        select: {
          status: true,
          scaleMin: true,
          scaleMax: true,
          criteria: { orderBy: { position: "asc" }, select: { id: true } },
        },
      },
    },
  });
  if (!assignment) {
    notFound();
  }

  const { event } = assignment;
  if (!canEditSubmission(event.status)) {
    logLocked(eventId, event.status);
    return {
      errors: [{ code: "submission_locked", path: [] }],
      entered: form.entered,
    };
  }

  // Only the event's own criteria are read, so every score written belongs
  // to the assignment's event (Score has no eventId to enforce that).
  const submission = validateScoreSubmission(event, form.value);
  if (!submission.ok) {
    return { errors: submission.errors, entered: form.entered };
  }

  const now = new Date();
  const saved = await db.$transaction(async (tx) => {
    // Re-checks the lock in the write itself (the rule canEditSubmission
    // applies), so a close that lands after the check above still wins.
    const { count } = await tx.assignment.updateMany({
      where: { id: assignment.id, event: { status: "JUDGING" } },
      data: { comment: submission.value.comment, submittedAt: now },
    });
    if (count === 0) {
      return false;
    }
    for (const { criterionId, value } of submission.value.scores) {
      await tx.score.upsert({
        where: {
          assignmentId_criterionId: {
            assignmentId: assignment.id,
            criterionId,
          },
        },
        create: { assignmentId: assignment.id, criterionId, value },
        update: { value },
      });
    }
    return true;
  });
  if (!saved) {
    const current = await db.event.findUnique({
      where: { id: eventId },
      select: { status: true },
    });
    logLocked(eventId, current?.status ?? event.status);
    return {
      errors: [{ code: "submission_locked", path: [] }],
      entered: form.entered,
    };
  }

  redirect(`/events/${eventId}/judge`);
}

/** Logs an edit refused by locking, without the user, judge, or team. */
function logLocked(eventId: string, status: EventStatus): void {
  console.warn(JSON.stringify({ msg: "submission_locked", eventId, status }));
}
