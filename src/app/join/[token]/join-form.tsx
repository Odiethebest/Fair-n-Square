"use client";

import { useActionState } from "react";
import { JOIN_ERROR_MESSAGES } from "@/app/join/[token]/join-messages";
import { acceptInvite } from "@/server/actions/invites";
import type { AcceptInviteState } from "@/server/validation/invite-forms";

const INITIAL_STATE: AcceptInviteState = { errors: [] };

/**
 * The Join button. The action checks the token and the user's roles again,
 * and on success redirects to /events.
 */
export function JoinForm({ token, label }: { token: string; label: string }) {
  const [state, formAction, pending] = useActionState(
    acceptInvite,
    INITIAL_STATE,
  );
  const errors = pending ? [] : state.errors;

  return (
    <form action={formAction} className="mt-6">
      <input type="hidden" name="token" value={token} />
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md bg-zinc-900 px-4 py-3 text-base font-medium text-white hover:bg-zinc-700 disabled:opacity-50 sm:w-auto dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
      >
        {pending ? "Joining…" : label}
      </button>
      {errors.length > 0 && (
        <div
          role="alert"
          className="mt-3 rounded-md border border-red-300 p-3 text-sm text-red-700 dark:border-red-800 dark:text-red-400"
        >
          {errors.map((error) => (
            <p key={error.code}>{JOIN_ERROR_MESSAGES[error.code]}</p>
          ))}
        </div>
      )}
    </form>
  );
}
