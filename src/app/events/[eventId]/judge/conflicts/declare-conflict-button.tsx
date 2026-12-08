"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { conflictErrorMessage } from "@/app/events/[eventId]/conflict-messages";
import { declareOwnConflict } from "@/server/actions/conflicts";
import type { ConflictFormState } from "@/server/validation/conflict-form";

const INITIAL_STATE: ConflictFormState = { errors: [] };

/**
 * Declares the judge's own conflict with one team, after a second tap to
 * confirm, since only an organizer can remove it. The server takes the
 * judge from the session and checks the team, the role, and the status.
 */
export function DeclareConflictButton({
  eventId,
  teamId,
  teamName,
}: {
  eventId: string;
  teamId: string;
  teamName: string;
}) {
  const [state, formAction, pending] = useActionState(
    declareOwnConflict,
    INITIAL_STATE,
  );
  const [confirming, setConfirming] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (state.saved) {
      router.refresh();
    }
  }, [state, router]);

  return (
    <div className="mt-2">
      {confirming ? (
        <form action={formAction} className="flex flex-wrap gap-2">
          <input type="hidden" name="eventId" value={eventId} />
          <input type="hidden" name="teamId" value={teamId} />
          <button
            type="submit"
            disabled={pending}
            aria-label={`Confirm the conflict with ${teamName}`}
            className="min-h-11 rounded-md bg-red-700 px-4 py-2 text-base font-medium text-white hover:bg-red-600 disabled:opacity-50"
          >
            {pending ? "Saving…" : "Confirm conflict"}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => setConfirming(false)}
            className="min-h-11 rounded-md border border-zinc-300 px-4 py-2 text-base font-medium hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            Cancel
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          aria-label={`Declare a conflict with ${teamName}`}
          className="min-h-11 rounded-md border border-zinc-300 px-4 py-2 text-base font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
        >
          Declare conflict
        </button>
      )}
      {!pending && state.errors.length > 0 && (
        <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-400">
          {state.errors
            .map((error) => conflictErrorMessage("judge", error.code))
            .join(" ")}
        </p>
      )}
    </div>
  );
}
