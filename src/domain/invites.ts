/** How long a new invite link works. Decided on 2026-12-05; change it here. */
export const INVITE_TTL_DAYS = 14;

/** The stored fields that decide whether an invite still works. */
export type InviteValidity = { expiresAt: Date; revokedAt: Date | null };

export type InviteState = "active" | "expired" | "revoked";

// RED stub (#42): replaced in the GREEN commit.
export function inviteExpiresAt(now: Date): Date {
  return now;
}

// RED stub (#42): replaced in the GREEN commit.
export function inviteState(_invite: InviteValidity, _now: Date): InviteState {
  return "active";
}
