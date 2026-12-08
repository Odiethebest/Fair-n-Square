"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { conflictErrorMessage } from "@/app/events/[eventId]/conflict-messages";
import { removeConflict } from "@/server/actions/conflicts";
import type { ConflictFormState } from "@/server/validation/conflict-form";

const INITIAL_STATE: ConflictFormState = { errors: [] };

/** Removes one conflict. The server checks the role, the pair, and the status. */
export function RemoveConflictButton({
  eventId,
  judgeId,
  teamId,
  label,
}: {
  eventId: string;
  judgeId: string;
  teamId: string;
  /** Names the pair for screen readers, e.g. "Judge 2 and Alpha". */
  label: string;
}) {
  const [state, formAction, pending] = useActionState(
    removeConflict,
    INITIAL_STATE,
  );
  const router = useRouter();

  useEffect(() => {
    if (state.saved) {
      router.refresh();
    }
  }, [state, router]);

  return (
    <div className="shrink-0">
      <form action={formAction}>
        <input type="hidden" name="eventId" value={eventId} />
        <input type="hidden" name="judgeId" value={judgeId} />
        <input type="hidden" name="teamId" value={teamId} />
        <button
          type="submit"
          disabled={pending}
          aria-label={`Remove the conflict of ${label}`}
          className="min-h-11 rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
        >
          {pending ? "Removing…" : "Remove"}
        </button>
      </form>
      {!pending && state.errors.length > 0 && (
        <p role="alert" className="mt-1 text-sm text-red-700 dark:text-red-400">
          {state.errors
            .map((error) => conflictErrorMessage("organizer", error.code))
            .join(" ")}
        </p>
      )}
    </div>
  );
}
