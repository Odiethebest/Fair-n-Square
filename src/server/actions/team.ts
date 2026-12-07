"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { EVENT_STATUSES } from "@/domain/event-status";
import type { EventStatus } from "@/domain/rubric";
import { canEditTeamDetails, validateTeamDetails } from "@/domain/team-details";
import { requireEventRole } from "@/server/auth";
import { db } from "@/server/db";
import {
  parseTeamDetailsForm,
  type UpdateTeamDetailsState,
} from "@/server/validation/team-details-form";

/** The statuses canEditTeamDetails allows, for the in-transaction re-check. */
const EDITABLE_STATUSES = EVENT_STATUSES.filter(canEditTeamDetails);

/**
 * Saves the description, table number, and demo URL of the caller's own
 * team. Team members only, and only while the event is DRAFT or JUDGING
 * (src/domain/team-details.ts). The team comes from the caller's TEAM
 * membership, never from the client, and the name stays the organizer's.
 * Failures come back as error codes with what was typed, and save nothing.
 */
export async function updateTeamDetails(
  _prevState: UpdateTeamDetailsState,
  formData: FormData,
): Promise<UpdateTeamDetailsState> {
  const { userId, eventId } = await requireEventRole(formData.get("eventId"), [
    "TEAM",
  ]);

  const form = parseTeamDetailsForm(formData);
  if (!form.ok) {
    return { errors: [{ code: form.error, path: [] }] };
  }

  // At most one TEAM membership per user and event, and its team is set
  // (a database CHECK).
  const membership = await db.eventMember.findFirst({
    where: { eventId, userId, role: "TEAM" },
    select: { teamId: true, event: { select: { status: true } } },
  });
  if (!membership?.teamId) {
    // Removed between the role check and this read.
    notFound();
  }
  const { teamId, event } = membership;

  if (!canEditTeamDetails(event.status)) {
    logLocked(eventId, event.status);
    return {
      errors: [{ code: "details_locked", path: [] }],
      entered: form.entered,
    };
  }

  const details = validateTeamDetails(form.value);
  if (!details.ok) {
    return { errors: details.errors, entered: form.entered };
  }

  const saved = await db.$transaction(async (tx) => {
    // Re-checks the lock by writing the event row, which row-locks it until
    // commit: a close in progress makes this wait and then re-read the
    // committed status, and a close that starts later waits for this save.
    // So no details change after judging closes. Only updatedAt moves.
    const open = await tx.event.updateMany({
      where: { id: eventId, status: { in: EDITABLE_STATUSES } },
      data: { updatedAt: new Date() },
    });
    if (open.count === 0) {
      return false;
    }
    await tx.team.update({
      where: { id: teamId },
      data: details.value,
    });
    return true;
  });
  if (!saved) {
    const current = await db.event.findUnique({
      where: { id: eventId },
      select: { status: true },
    });
    logLocked(eventId, current?.status ?? event.status);
    return {
      errors: [{ code: "details_locked", path: [] }],
      entered: form.entered,
    };
  }

  revalidatePath(`/events/${eventId}/team`);
  return { errors: [], saved: true };
}

/** Logs an edit refused by locking, without the user or team. */
function logLocked(eventId: string, status: EventStatus): void {
  console.warn(JSON.stringify({ msg: "team_details_locked", eventId, status }));
}
