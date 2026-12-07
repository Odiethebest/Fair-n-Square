"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { conflictErrorMessage } from "@/app/events/[eventId]/conflict-messages";
import { declareConflict } from "@/server/actions/conflicts";
import type { ConflictFormState } from "@/server/validation/conflict-form";

const INITIAL_STATE: ConflictFormState = { errors: [] };

const SELECT_CLASS =
  "mt-1 block w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-base dark:border-zinc-700 dark:bg-zinc-900";

/**
 * The organizer's form for any judge–team pair. The judge's value is their
 * membership ID; the server checks it is a JUDGE of this event, and the team
 * its own, before writing.
 */
export function DeclareConflictForm({
  eventId,
  judges,
  teams,
}: {
  eventId: string;
  judges: { id: string; label: string }[];
  teams: { id: string; name: string }[];
}) {
  const [state, formAction, pending] = useActionState(
    declareConflict,
    INITIAL_STATE,
  );
  const router = useRouter();

  useEffect(() => {
    if (state.saved) {
      router.refresh();
    }
  }, [state, router]);

  return (
    <div className="mt-3">
      <form action={formAction} className="grid gap-3 sm:grid-cols-2">
        <input type="hidden" name="eventId" value={eventId} />
        <label className="block text-sm font-medium">
          Judge
          <select
            name="judgeId"
            required
            defaultValue=""
            className={SELECT_CLASS}
          >
            <option value="" disabled>
              Pick a judge
            </option>
            {judges.map((judge) => (
              <option key={judge.id} value={judge.id}>
                {judge.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium">
          Team
          <select
            name="teamId"
            required
            defaultValue=""
            className={SELECT_CLASS}
          >
            <option value="" disabled>
              Pick a team
            </option>
            {teams.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-md bg-zinc-900 px-4 py-2 text-base font-medium text-white hover:bg-zinc-700 disabled:opacity-50 sm:col-span-2 sm:w-auto sm:justify-self-start dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
        >
          {pending ? "Saving…" : "Declare conflict"}
        </button>
      </form>
      {!pending && state.errors.length > 0 && (
        <p
          role="alert"
          className="mt-3 rounded-md border border-red-300 p-3 text-sm text-red-700 dark:border-red-800 dark:text-red-400"
        >
          {state.errors
            .map((error) => conflictErrorMessage("organizer", error.code))
            .join(" ")}
        </p>
      )}
      {!pending && state.saved && (
        <p
          role="status"
          className="mt-3 text-sm text-zinc-600 dark:text-zinc-400"
        >
          {state.assignmentRemoved ? (
            <>
              Conflict declared. The judge&apos;s unscored assignment to this
              team was removed: run{" "}
              <Link
                href={`/events/${eventId}/manage/assignments`}
                className="underline underline-offset-4"
              >
                Assign judges
              </Link>{" "}
              again to fill the gap.
            </>
          ) : (
            "Conflict declared."
          )}
        </p>
      )}
    </div>
  );
}
