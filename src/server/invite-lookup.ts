import {
  inviteState,
  type JoinInvite,
  type JoinMembership,
} from "@/domain/invites";
import { db } from "@/server/db";
import { hashInviteToken } from "@/server/invite-token";
import { parseInviteToken } from "@/server/validation/invite-forms";

/**
 * Internal to the join query and action, which call requireUser() first.
 * Joining is the third authorization exception (docs/claude/security.md):
 * the joiner isn't a member yet, so the token is the authorization. The
 * token's hash selects the one invite a caller may act on, and they act only
 * on that invite's event, role, and team.
 */

/** An invite that works now, with what it grants. */
export type JoinableInvite = {
  eventId: string;
  eventName: string;
  grant: JoinInvite;
  /** Set exactly when the grant is a team. */
  teamName: string | null;
};

type RejectionReason =
  "malformed" | "unknown" | "expired" | "revoked" | "unsupported_role";

/**
 * The invite for `token` if it can be used at `now`; otherwise null, the same
 * for every reason, so callers can't tell an unknown token from a revoked
 * one. Each rejection is logged with its reason only: never the token, its
 * hash, or the user.
 */
export async function findJoinableInvite(
  token: unknown,
  now: Date,
): Promise<JoinableInvite | null> {
  const parsed = parseInviteToken(token);
  if (!parsed.ok) {
    return reject("malformed");
  }

  const invite = await db.invite.findUnique({
    where: { tokenHash: hashInviteToken(parsed.value) },
    select: {
      eventId: true,
      role: true,
      teamId: true,
      expiresAt: true,
      revokedAt: true,
      event: { select: { name: true } },
      team: { select: { name: true } },
    },
  });
  if (!invite) {
    return reject("unknown");
  }

  const state = inviteState(invite, now);
  if (state !== "active") {
    return reject(state);
  }

  const base = { eventId: invite.eventId, eventName: invite.event.name };
  if (invite.role === "JUDGE") {
    return { ...base, grant: { role: "JUDGE" }, teamName: null };
  }
  if (invite.role === "TEAM" && invite.teamId !== null && invite.team) {
    return {
      ...base,
      grant: { role: "TEAM", teamId: invite.teamId },
      teamName: invite.team.name,
    };
  }
  // The app never creates ORGANIZER invites, and joining never grants that
  // role, even if such a row gets into the database.
  return reject("unsupported_role");
}

/** The user's memberships in one event, as decideJoin takes them. */
export async function membershipsInEvent(
  userId: string,
  eventId: string,
): Promise<JoinMembership[]> {
  return db.eventMember.findMany({
    where: { eventId, userId },
    select: { role: true, teamId: true },
  });
}

function reject(reason: RejectionReason): null {
  console.warn(JSON.stringify({ msg: "invite_rejected", reason }));
  return null;
}
