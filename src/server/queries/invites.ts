import { notFound } from "next/navigation";
import {
  decideJoin,
  inviteState,
  type InviteState,
  type JoinDecision,
} from "@/domain/invites";
import { requireEventRole, requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { findJoinableInvite, membershipsInEvent } from "@/server/invite-lookup";

/** The newest link for one target (the judges, or one team). Never the token or its hash. */
export type InviteLinkStatusDto = {
  inviteId: string;
  state: InviteState;
  expiresAt: Date;
};

export type InvitesPageDto = {
  id: string;
  name: string;
  /** Null until the organizer creates the first judge link. */
  judgeLink: InviteLinkStatusDto | null;
  /** In the order the teams were added. */
  teams: { id: string; name: string; link: InviteLinkStatusDto | null }[];
};

/** Newest first; the ID breaks a tie so the order is always the same. */
const NEWEST_FIRST = [{ createdAt: "desc" as const }, { id: "desc" as const }];

/** Only what the page shows. tokenHash is never selected. */
const LINK_FIELDS = { id: true, expiresAt: true, revokedAt: true } as const;

/**
 * The organizer's invites page: the event's judge link and its teams, each
 * with the state of its newest link.
 */
export async function getInvitesPage(
  eventId: unknown,
): Promise<InvitesPageDto> {
  const access = await requireEventRole(eventId, ["ORGANIZER"]);

  const event = await db.event.findUnique({
    where: { id: access.eventId },
    select: {
      id: true,
      name: true,
      invites: {
        where: { role: "JUDGE" },
        orderBy: NEWEST_FIRST,
        take: 1,
        select: LINK_FIELDS,
      },
      teams: {
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        select: {
          id: true,
          name: true,
          invites: { orderBy: NEWEST_FIRST, take: 1, select: LINK_FIELDS },
        },
      },
    },
  });
  if (!event) {
    // Deleted between the role check and this read.
    notFound();
  }

  const now = new Date();
  return {
    id: event.id,
    name: event.name,
    judgeLink: toLinkStatus(event.invites[0], now),
    teams: event.teams.map((team) => ({
      id: team.id,
      name: team.name,
      link: toLinkStatus(team.invites[0], now),
    })),
  };
}

function toLinkStatus(
  invite: { id: string; expiresAt: Date; revokedAt: Date | null } | undefined,
  now: Date,
): InviteLinkStatusDto | null {
  if (invite === undefined) {
    return null;
  }
  return {
    inviteId: invite.id,
    state: inviteState(invite, now),
    expiresAt: invite.expiresAt,
  };
}

/**
 * What the join page shows for a token: `invite_invalid` for a malformed,
 * unknown, expired, or revoked one alike, or what the invite grants and
 * whether this user may join with it.
 */
export type InvitePreviewDto =
  | { ok: false; error: "invite_invalid" }
  | {
      ok: true;
      eventName: string;
      role: "JUDGE" | "TEAM";
      /** Set exactly when the role is TEAM. */
      teamName: string | null;
      decision: JoinDecision;
    };

/**
 * The join page's view of a token. Reads only: joining is acceptInvite's
 * job. A signed-out page request is redirected to sign-in, which returns
 * here afterwards.
 *
 * The third authorization exception (docs/claude/security.md): it calls
 * requireUser(), not requireEventRole, because the user isn't a member yet.
 * The token selects the one invite it reads, and it shows only that
 * invite's event name, role, and team name.
 */
export async function getInvitePreview(
  token: unknown,
): Promise<InvitePreviewDto> {
  const { userId } = await requireUser();

  const invite = await findJoinableInvite(token, new Date());
  if (!invite) {
    return { ok: false, error: "invite_invalid" };
  }

  const memberships = await membershipsInEvent(userId, invite.eventId);
  return {
    ok: true,
    eventName: invite.eventName,
    role: invite.grant.role,
    teamName: invite.teamName,
    decision: decideJoin(memberships, invite.grant),
  };
}
