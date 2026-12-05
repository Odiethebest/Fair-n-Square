import type { EventRole } from "@/domain/event-access";

/** How long a new invite link works. Decided on 2026-12-05; change it here. */
export const INVITE_TTL_DAYS = 14;

/** The stored fields that decide whether an invite still works. */
export type InviteValidity = { expiresAt: Date; revokedAt: Date | null };

export type InviteState = "active" | "expired" | "revoked";

const DAY_MS = 24 * 60 * 60 * 1000;

/** When an invite created at `now` stops working. */
export function inviteExpiresAt(now: Date): Date {
  return new Date(now.getTime() + INVITE_TTL_DAYS * DAY_MS);
}

/**
 * Whether an invite works at `now`. A revoked invite is "revoked" whatever
 * its times; otherwise it expires at `expiresAt` exactly.
 */
export function inviteState(invite: InviteValidity, now: Date): InviteState {
  if (invite.revokedAt !== null) {
    return "revoked";
  }
  return now.getTime() >= invite.expiresAt.getTime() ? "expired" : "active";
}

/** One of the user's memberships in the invite's event. */
export type JoinMembership = { role: EventRole; teamId: string | null };

/** What an invite grants. Organizer invites don't exist. */
export type JoinInvite = { role: "JUDGE" } | { role: "TEAM"; teamId: string };

export type JoinErrorCode =
  | "team_member_cannot_judge"
  | "judge_cannot_join_team"
  | "already_on_another_team";

export type JoinError = { code: JoinErrorCode; path: (string | number)[] };

export type JoinDecision =
  | { ok: true; value: "join" | "already_member" }
  | { ok: false; errors: JoinError[] };

// RED stub (#42): replaced in the GREEN commit.
export function decideJoin(
  _memberships: readonly JoinMembership[],
  _invite: JoinInvite,
): JoinDecision {
  return { ok: false, errors: [] };
}
