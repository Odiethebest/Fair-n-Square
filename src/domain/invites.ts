import type { EventRole } from "@/domain/event-access";

/** How long a new invite link works. Decided on 2026-12-05; change it here. */
export const INVITE_TTL_DAYS = 14;
export const MAX_TEAM_NAME_LENGTH = 60;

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

const JOIN: JoinDecision = { ok: true, value: "join" };

/**
 * Whether a user with these memberships in the invite's event may join with
 * it (decided on 2026-12-05). Holding the invite's role already is
 * "already_member", whatever else the user holds, so joining again does
 * nothing. Otherwise a team member can't become a judge, and a judge or a
 * member of another team can't join a team; every reason that applies is
 * reported. Organizing never blocks.
 */
export function decideJoin(
  memberships: readonly JoinMembership[],
  invite: JoinInvite,
): JoinDecision {
  const isJudge = memberships.some((m) => m.role === "JUDGE");
  const isOnATeam = memberships.some((m) => m.role === "TEAM");

  if (invite.role === "JUDGE") {
    if (isJudge) {
      return { ok: true, value: "already_member" };
    }
    return isOnATeam ? refuse(["team_member_cannot_judge"]) : JOIN;
  }

  const isOnInviteTeam = memberships.some(
    (m) => m.role === "TEAM" && m.teamId === invite.teamId,
  );
  if (isOnInviteTeam) {
    return { ok: true, value: "already_member" };
  }
  const codes: JoinErrorCode[] = [];
  if (isOnATeam) {
    codes.push("already_on_another_team");
  }
  if (isJudge) {
    codes.push("judge_cannot_join_team");
  }
  return codes.length > 0 ? refuse(codes) : JOIN;
}

function refuse(codes: JoinErrorCode[]): JoinDecision {
  return { ok: false, errors: codes.map((code) => ({ code, path: [] })) };
}

export type TeamNameErrorCode =
  "team_name_required" | "team_name_too_long" | "team_name_duplicate";

export type TeamNameError = {
  code: TeamNameErrorCode;
  path: (string | number)[];
};

export type TeamNameResult =
  { ok: true; value: string } | { ok: false; errors: TeamNameError[] };

// RED stub (#42): replaced in the GREEN commit.
export function validateTeamName(
  _name: string,
  _existingNames: readonly string[],
): TeamNameResult {
  return { ok: false, errors: [] };
}
