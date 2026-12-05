"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState, type FormEvent } from "react";
import { NewLinkNotice } from "@/app/events/[eventId]/manage/invites/new-link-notice";
import type { InviteState } from "@/domain/invites";
import { createInvite, revokeInvite } from "@/server/actions/invites";
import type {
  CreateInviteErrorCode,
  CreateInviteState,
  RevokeInviteErrorCode,
  RevokeInviteState,
} from "@/server/validation/invite-forms";

const ERROR_MESSAGES: Record<
  CreateInviteErrorCode | RevokeInviteErrorCode,
  string
> = {
  invalid_request:
    "The request couldn't be read. Reload the page and try again.",
  invite_not_found:
    "This link was already revoked. Reload the page to see its status now.",
};

const REPLACE_CONFIRMATION =
  "Replace this link? The current link will stop working. People who already joined stay in the event.";
const REVOKE_CONFIRMATION =
  "Revoke this link? It will stop working. People who already joined stay in the event.";

const INITIAL_CREATE: CreateInviteState = { errors: [] };
const INITIAL_REVOKE: RevokeInviteState = { errors: [] };

const buttonClass =
  "rounded-md px-3 py-2 text-sm font-medium disabled:opacity-50";
const primaryButtonClass = `${buttonClass} bg-zinc-900 text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300`;
const secondaryButtonClass = `${buttonClass} border border-zinc-300 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800`;

function confirmOrCancel(message: string) {
  return (event: FormEvent<HTMLFormElement>) => {
    if (!window.confirm(message)) {
      event.preventDefault();
    }
  };
}

/**
 * The status of one target's link (the judges', or a team's), with buttons
 * to create or replace it and to revoke it. A new link is shown once. The
 * page refreshes after each success so the status is current; the server
 * checks the role and the invite again.
 */
export function InviteLinkControls({
  eventId,
  teamId,
  targetName,
  link,
  statusText,
  createLabel,
}: {
  eventId: string;
  /** Set for a team's link; left out for the judge link. */
  teamId?: string;
  /** Who the link is for, as screen readers should hear it on the buttons. */
  targetName: string;
  link: { inviteId: string; state: InviteState } | null;
  statusText: string;
  createLabel: string;
}) {
  const [createState, createAction, creating] = useActionState(
    createInvite,
    INITIAL_CREATE,
  );
  const [revokeState, revokeAction, revoking] = useActionState(
    revokeInvite,
    INITIAL_REVOKE,
  );
  const router = useRouter();

  // The link to show, and the errors of whichever action answered last.
  const [shownPath, setShownPath] = useState<string | null>(null);
  const [errors, setErrors] = useState<
    CreateInviteState["errors"] | RevokeInviteState["errors"]
  >([]);
  const [seenCreate, setSeenCreate] = useState(createState);
  if (createState !== seenCreate) {
    setSeenCreate(createState);
    setShownPath(createState.link?.joinPath ?? null);
    setErrors(createState.errors);
  }
  const [seenRevoke, setSeenRevoke] = useState(revokeState);
  if (revokeState !== seenRevoke) {
    setSeenRevoke(revokeState);
    if (revokeState.revoked) {
      setShownPath(null);
    }
    setErrors(revokeState.errors);
  }

  useEffect(() => {
    if (createState.link) {
      router.refresh();
    }
  }, [createState, router]);
  useEffect(() => {
    if (revokeState.revoked) {
      router.refresh();
    }
  }, [revokeState, router]);

  const pending = creating || revoking;
  const isActive = link?.state === "active";

  return (
    <div>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">{statusText}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <form
          action={createAction}
          onSubmit={
            isActive ? confirmOrCancel(REPLACE_CONFIRMATION) : undefined
          }
        >
          <input type="hidden" name="eventId" value={eventId} />
          <input type="hidden" name="role" value={teamId ? "TEAM" : "JUDGE"} />
          {teamId && <input type="hidden" name="teamId" value={teamId} />}
          <button
            type="submit"
            disabled={pending}
            className={primaryButtonClass}
          >
            {createLabel}
            <span className="sr-only"> for {targetName}</span>
          </button>
        </form>
        {link && isActive && (
          <form
            action={revokeAction}
            onSubmit={confirmOrCancel(REVOKE_CONFIRMATION)}
          >
            <input type="hidden" name="eventId" value={eventId} />
            <input type="hidden" name="inviteId" value={link.inviteId} />
            <button
              type="submit"
              disabled={pending}
              className={secondaryButtonClass}
            >
              Revoke
              <span className="sr-only"> the link for {targetName}</span>
            </button>
          </form>
        )}
      </div>
      {!pending && errors.length > 0 && (
        <div
          role="alert"
          className="mt-2 text-sm text-red-700 dark:text-red-400"
        >
          {errors.map((error) => (
            <p key={error.code}>{ERROR_MESSAGES[error.code]}</p>
          ))}
        </div>
      )}
      {!pending && shownPath && (
        <NewLinkNotice
          heading={`New link for ${targetName}`}
          joinPath={shownPath}
        />
      )}
    </div>
  );
}
