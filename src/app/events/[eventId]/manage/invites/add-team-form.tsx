"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useId, useState } from "react";
import { NewLinkNotice } from "@/app/events/[eventId]/manage/invites/new-link-notice";
import { MAX_TEAM_NAME_LENGTH } from "@/domain/invites";
import { addTeam } from "@/server/actions/invites";
import type {
  AddTeamErrorCode,
  AddTeamState,
} from "@/server/validation/invite-forms";

const ERROR_MESSAGES: Record<AddTeamErrorCode, string> = {
  invalid_request: "The form couldn't be read. Reload the page and try again.",
  team_name_required: "Enter a team name.",
  team_name_too_long: `Use ${MAX_TEAM_NAME_LENGTH} characters or fewer for the team name.`,
  team_name_duplicate:
    "Another team in this event already has this name. Names are compared ignoring case.",
};

const INITIAL_STATE: AddTeamState = { errors: [] };

/**
 * Adds a team and shows its new link once. The page refreshes after each
 * success, so the team list shows the new team.
 */
export function AddTeamForm({ eventId }: { eventId: string }) {
  const [state, formAction, pending] = useActionState(addTeam, INITIAL_STATE);
  const [name, setName] = useState(state.entered?.name ?? "");
  const router = useRouter();
  const id = useId();

  // Keep what was typed after a failure; clear the field after a success.
  const [adoptedState, setAdoptedState] = useState(state);
  if (state !== adoptedState) {
    setAdoptedState(state);
    setName(state.link ? "" : (state.entered?.name ?? name));
  }

  useEffect(() => {
    if (state.link) {
      router.refresh();
    }
  }, [state, router]);

  const errors = pending ? [] : state.errors;
  const errorId = `${id}-error`;

  return (
    <div className="mt-3">
      <form action={formAction} className="flex flex-col gap-2 sm:flex-row">
        <input type="hidden" name="eventId" value={eventId} />
        <label htmlFor={`${id}-name`} className="sr-only">
          Team name
        </label>
        <input
          id={`${id}-name`}
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Team name"
          autoComplete="off"
          aria-invalid={errors.length > 0}
          aria-describedby={errors.length > 0 ? errorId : undefined}
          className="w-full min-w-0 rounded-md border border-zinc-300 bg-white px-3 py-2 text-base aria-[invalid=true]:border-red-600 dark:border-zinc-700 dark:bg-zinc-900 dark:aria-[invalid=true]:border-red-400"
        />
        <button
          type="submit"
          disabled={pending}
          className="shrink-0 rounded-md bg-zinc-900 px-4 py-2 text-base font-medium text-white hover:bg-zinc-700 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
        >
          Add team
        </button>
      </form>
      {errors.length > 0 && (
        <div
          id={errorId}
          role="alert"
          className="mt-1 text-sm text-red-700 dark:text-red-400"
        >
          {errors.map((error) => (
            <p key={error.code}>{ERROR_MESSAGES[error.code]}</p>
          ))}
        </div>
      )}
      {!pending && state.link && (
        <NewLinkNotice
          heading={`Link for team ${state.link.teamName}`}
          joinPath={state.link.joinPath}
        />
      )}
    </div>
  );
}
