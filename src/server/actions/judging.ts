"use server";

import { notFound, redirect } from "next/navigation";
import { canEditSubmission, validateScoreSubmission } from "@/domain/judging";
import type { EventStatus } from "@/domain/rubric";
import { logDenial, requireEventRole } from "@/server/auth";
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
    logDenial({ reason: "team_not_assigned", eventId, required: ["JUDGE"] });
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
  const saved = await db.$transaction(
    async (tx): Promise<"saved" | "locked" | "removed"> => {
      // Re-checks the lock (the rule canEditSubmission applies) by writing the
      // event row, which row-locks it until commit. A close in progress makes
      // this wait and then re-read the committed status; a close that starts
      // later waits for this submission. So no scores land after a close.
      // Postgres row locks need raw SQL in Prisma; this write (which moves
      // only Event.updatedAt) takes one through the generated client instead.
      const open = await tx.event.updateMany({
        where: { id: eventId, status: "JUDGING" },
        data: { status: "JUDGING" },
      });
      if (open.count === 0) {
        return "locked";
      }
      // A conflict declared since the read above may have removed this
      // unsubmitted assignment (#45); then there is nothing to submit to.
      const updated = await tx.assignment.updateMany({
        where: { id: assignment.id },
        data: { comment: submission.value.comment, submittedAt: now },
      });
      if (updated.count === 0) {
        return "removed";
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
      return "saved";
    },
  );
  if (saved === "removed") {
    // The same 404 as a team that was never assigned to this judge.
    notFound();
  }
  if (saved === "locked") {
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
