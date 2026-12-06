"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { assignJudges } from "@/server/actions/assignments";
import type {
  AssignJudgesErrorCode,
  AssignJudgesState,
} from "@/server/validation/assignment-form";

const INITIAL_STATE: AssignJudgesState = { errors: [] };

/** The message for one error. A short team is named, if the page knows it. */
function errorMessage(
  error: AssignJudgesState["errors"][number],
  teamNames: Readonly<Record<string, string>>,
  judgesPerTeam: number,
): string {
  const messages: Record<AssignJudgesErrorCode, () => string> = {
    not_enough_judges: () => {
      const teamId = error.path[1];
      const name = typeof teamId === "string" ? teamNames[teamId] : undefined;
      const team = name === undefined ? "A team" : `Team ${name}`;
      return `${team} can't get ${judgesPerTeam} judges: too few judges are left after its conflicts and current judges. Invite more judges, then run it again.`;
    },
    assignment_locked: () =>
      "Judging is closed, so assignments can't change. Reload the page to see the event's status now.",
  };
  return messages[error.code]();
}

function successMessage(added: number): string {
  if (added === 0) {
    return "Every team already has its judges. Nothing changed.";
  }
  return added === 1 ? "Added 1 assignment." : `Added ${added} assignments.`;
}

/**
 * The Assign judges button. The server checks the role and the status
 * again. After a success the page refreshes, so the team list shows the
 * new judges.
 */
export function AssignJudgesForm({
  eventId,
  judgesPerTeam,
  teamNames,
}: {
  eventId: string;
  judgesPerTeam: number;
  /** Team names by ID, to name a team that can't be filled. */
  teamNames: Readonly<Record<string, string>>;
}) {
  const [state, formAction, pending] = useActionState(
    assignJudges,
    INITIAL_STATE,
  );
  const router = useRouter();

  useEffect(() => {
    if (state.added !== undefined) {
      router.refresh();
    }
  }, [state, router]);

  return (
    <div className="mt-3">
      <form action={formAction}>
        <input type="hidden" name="eventId" value={eventId} />
        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-md bg-zinc-900 px-4 py-2 text-base font-medium text-white hover:bg-zinc-700 disabled:opacity-50 sm:w-auto dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
        >
          {pending ? "Assigning…" : "Assign judges"}
        </button>
      </form>
      {!pending && state.errors.length > 0 && (
        <div
          role="alert"
          className="mt-3 rounded-md border border-red-300 p-3 text-sm text-red-700 dark:border-red-800 dark:text-red-400"
        >
          {state.errors.map((error) => (
            <p key={`${error.code}-${error.path.join("/")}`}>
              {errorMessage(error, teamNames, judgesPerTeam)}
            </p>
          ))}
        </div>
      )}
      {!pending && state.added !== undefined && (
        <p
          role="status"
          className="mt-3 text-sm text-zinc-600 dark:text-zinc-400"
        >
          {successMessage(state.added)}
        </p>
      )}
    </div>
  );
}
