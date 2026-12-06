"use client";

import { useActionState, type FormEvent } from "react";
import type { EventStatus } from "@/domain/rubric";
import { changeEventStatus } from "@/server/actions/events";
import type {
  ChangeEventStatusErrorCode,
  ChangeEventStatusState,
  ReturnToPage,
} from "@/server/validation/event-status-form";

const ERROR_MESSAGES: Record<ChangeEventStatusErrorCode, string> = {
  invalid_request:
    "The request couldn't be read. Reload the page and try again.",
  transition_not_allowed:
    "The event can't move to that status from its current one. Reload the page to see its status now.",
  status_changed:
    "Someone else changed the event's status first. Reload the page to see its status now.",
};

/** Button text by target status. DRAFT is never a target. */
const ACTION_LABELS: Record<EventStatus, string> = {
  DRAFT: "Move back to draft",
  JUDGING: "Open judging",
  CLOSED: "Close judging",
  RELEASED: "Release results",
};

/** What each move means for judges and teams, shown under its button. */
const ACTION_HINTS: Record<EventStatus, string> = {
  DRAFT: "",
  JUDGING: "Judges can submit and change scores.",
  CLOSED: "Judges can no longer change scores.",
  RELEASED:
    "Every member sees the ranking, and each team sees its own scores and comments. This can't be undone.",
};

const RELEASE_CONFIRMATION =
  "Release the results? Every member of the event will see the ranking, and this can't be undone.";

const INITIAL_STATE: ChangeEventStatusState = { errors: [] };

function labelFor(from: EventStatus, to: EventStatus): string {
  return from === "CLOSED" && to === "JUDGING"
    ? "Reopen judging"
    : ACTION_LABELS[to];
}

/** Releasing can't be undone, so it asks first. Cancelling stops the action. */
function confirmRelease(event: FormEvent<HTMLFormElement>) {
  if (!window.confirm(RELEASE_CONFIRMATION)) {
    event.preventDefault();
  }
}

/**
 * One button per status the event can move to. The server checks the role
 * and the move again; this list only decides which buttons to show. With
 * `returnTo`, the action redirects to that page instead of the manage page.
 */
export function StatusActions({
  eventId,
  status,
  targets,
  returnTo,
}: {
  eventId: string;
  status: EventStatus;
  targets: readonly EventStatus[];
  returnTo?: ReturnToPage;
}) {
  const [state, formAction, pending] = useActionState(
    changeEventStatus,
    INITIAL_STATE,
  );

  if (targets.length === 0) {
    return (
      <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
        The results are released. This is the event&apos;s final status.
      </p>
    );
  }

  return (
    <div className="mt-3">
      <ul className="flex flex-col gap-4">
        {targets.map((to) => (
          <li key={to}>
            <form
              action={formAction}
              onSubmit={to === "RELEASED" ? confirmRelease : undefined}
            >
              <input type="hidden" name="eventId" value={eventId} />
              <input type="hidden" name="to" value={to} />
              {returnTo !== undefined && (
                <input type="hidden" name="returnTo" value={returnTo} />
              )}
              <button
                type="submit"
                disabled={pending}
                className="w-full rounded-md bg-zinc-900 px-4 py-2 text-base font-medium text-white hover:bg-zinc-700 disabled:opacity-50 sm:w-auto dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
              >
                {labelFor(status, to)}
              </button>
              <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                {ACTION_HINTS[to]}
              </p>
            </form>
          </li>
        ))}
      </ul>
      {state.errors.length > 0 && (
        <div
          role="alert"
          className="mt-3 rounded-md border border-red-300 p-3 text-sm text-red-700 dark:border-red-800 dark:text-red-400"
        >
          {state.errors.map((error) => (
            <p key={error.code}>{ERROR_MESSAGES[error.code]}</p>
          ))}
        </div>
      )}
    </div>
  );
}
