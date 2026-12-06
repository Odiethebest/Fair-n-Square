"use server";

import { notFound, redirect } from "next/navigation";
import { transitionStatus } from "@/domain/event-status";
import { validateEventDraft } from "@/domain/rubric";
import { requireEventRole, requireUser } from "@/server/auth";
import { db } from "@/server/db";
import {
  parseCreateEventForm,
  type CreateEventState,
} from "@/server/validation/create-event-form";
import {
  parseChangeEventStatusForm,
  type ChangeEventStatusState,
} from "@/server/validation/event-status-form";

/**
 * Creates a DRAFT event with its rubric and makes the caller its organizer,
 * then redirects to the manage page. Any signed-in user may create an event,
 * so there is no event role to check yet. On a validation failure nothing is
 * saved, and the errors go back to the form with the values as submitted.
 */
export async function createEvent(
  _prevState: CreateEventState,
  formData: FormData,
): Promise<CreateEventState> {
  const { userId } = await requireUser();

  const form = parseCreateEventForm(formData);
  if (!form.ok) {
    return { errors: [{ code: form.error, path: [] }] };
  }

  const draft = validateEventDraft(form.value);
  if (!draft.ok) {
    return { errors: draft.errors, entered: form.entered };
  }

  // One nested write, so the event, its criteria, and the organizer
  // membership are saved together or not at all.
  const event = await db.event.create({
    data: {
      name: draft.value.name,
      status: draft.value.status,
      judgesPerTeam: draft.value.judgesPerTeam,
      scaleMin: draft.value.scaleMin,
      scaleMax: draft.value.scaleMax,
      criteria: {
        create: draft.value.criteria.map((criterion) => ({
          name: criterion.name,
          weight: criterion.weight,
          position: criterion.position,
        })),
      },
      members: { create: { userId, role: "ORGANIZER" } },
    },
    select: { id: true },
  });

  redirect(`/events/${event.id}/manage`);
}

/**
 * Moves an event to the status named by the form's `to` field, if
 * src/domain/event-status.ts allows the move from its current status, then
 * redirects to the manage page so it shows the new status, or to the
 * results page when the form's returnTo is "results". Organizers only.
 * Failures come back as error codes and change nothing.
 */
export async function changeEventStatus(
  _prevState: ChangeEventStatusState,
  formData: FormData,
): Promise<ChangeEventStatusState> {
  const { eventId } = await requireEventRole(formData.get("eventId"), [
    "ORGANIZER",
  ]);

  const form = parseChangeEventStatusForm(formData);
  if (!form.ok) {
    return { errors: [{ code: form.error, path: [] }] };
  }

  const event = await db.event.findUnique({
    where: { id: eventId },
    select: { status: true },
  });
  if (!event) {
    // Deleted between the role check and this read.
    notFound();
  }

  const transition = transitionStatus(event.status, form.value.to);
  if (!transition.ok) {
    return { errors: transition.errors };
  }

  // Write only if the status is still the one the rule was checked against,
  // so a concurrent change can't be overwritten by a move it no longer allows.
  const { count } = await db.event.updateMany({
    where: { id: eventId, status: event.status },
    data: { status: transition.value },
  });
  if (count === 0) {
    return { errors: [{ code: "status_changed", path: ["status"] }] };
  }

  redirect(
    form.value.returnTo === "results"
      ? `/events/${eventId}/manage/results`
      : `/events/${eventId}/manage`,
  );
}
