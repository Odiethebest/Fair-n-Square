"use server";

import { redirect } from "next/navigation";
import {
  decideJoin,
  inviteExpiresAt,
  validateTeamName,
  type JoinInvite,
} from "@/domain/invites";
import { requireEventRole, requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { findJoinableInvite, membershipsInEvent } from "@/server/invite-lookup";
import { generateInviteToken } from "@/server/invite-token";
import { isUniqueViolation } from "@/server/prisma-errors";
import {
  parseAddTeamForm,
  parseCreateInviteForm,
  parseRevokeInviteForm,
  type AcceptInviteState,
  type AddTeamState,
  type CreateInviteState,
  type RevokeInviteState,
} from "@/server/validation/invite-forms";

/** Where a token's link points: the join page. Tokens are URL-safe already. */
function joinPath(token: string): string {
  return `/join/${token}`;
}

/**
 * Adds a team to the event together with its TEAM invite, and returns the
 * invite's link. The link is shown only now: the database keeps its hash.
 * Organizers only. A name the domain rejects saves nothing and comes back
 * with the name as entered.
 */
export async function addTeam(
  _prevState: AddTeamState,
  formData: FormData,
): Promise<AddTeamState> {
  const { eventId } = await requireEventRole(formData.get("eventId"), [
    "ORGANIZER",
  ]);

  const form = parseAddTeamForm(formData);
  if (!form.ok) {
    return { errors: [{ code: form.error, path: [] }] };
  }

  const existing = await db.team.findMany({
    where: { eventId },
    select: { name: true },
  });
  const name = validateTeamName(
    form.value.name,
    existing.map((team) => team.name),
  );
  if (!name.ok) {
    return { errors: name.errors, entered: form.value };
  }

  const { token, tokenHash } = generateInviteToken();
  try {
    // One nested write, so the team never exists without its link. The
    // invite takes its teamId and eventId from the team.
    await db.team.create({
      data: {
        eventId,
        name: name.value,
        invites: {
          create: {
            role: "TEAM",
            tokenHash,
            expiresAt: inviteExpiresAt(new Date()),
          },
        },
      },
      select: { id: true },
    });
  } catch (error) {
    // The same name added at the same moment by another request. (A token
    // hash collision would also be P2002, but 256 random bits won't collide.)
    if (isUniqueViolation(error)) {
      return {
        errors: [{ code: "team_name_duplicate", path: ["name"] }],
        entered: form.value,
      };
    }
    throw error;
  }

  return {
    errors: [],
    link: { joinPath: joinPath(token), teamName: name.value },
  };
}

/**
 * Creates a new link for the event's judges or for one of its teams, and
 * returns it once. The target's active link, if any, is revoked in the same
 * transaction, so each target has at most one active link. Organizers only.
 */
export async function createInvite(
  _prevState: CreateInviteState,
  formData: FormData,
): Promise<CreateInviteState> {
  const { eventId } = await requireEventRole(formData.get("eventId"), [
    "ORGANIZER",
  ]);

  const form = parseCreateInviteForm(formData);
  if (!form.ok) {
    return { errors: [{ code: form.error, path: [] }] };
  }
  const target: JoinInvite = form.value;
  const teamId = target.role === "TEAM" ? target.teamId : null;

  if (teamId !== null) {
    // Never trust a client's teamId: it must name a team in this event.
    const team = await db.team.findFirst({
      where: { id: teamId, eventId },
      select: { id: true },
    });
    if (!team) {
      return { errors: [{ code: "invalid_request", path: [] }] };
    }
  }

  const now = new Date();
  const { token, tokenHash } = generateInviteToken();
  await db.$transaction([
    // Expired and revoked links are left as they are.
    db.invite.updateMany({
      where: {
        eventId,
        role: target.role,
        teamId,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      data: { revokedAt: now },
    }),
    db.invite.create({
      data: {
        eventId,
        role: target.role,
        teamId,
        tokenHash,
        expiresAt: inviteExpiresAt(now),
      },
      select: { id: true },
    }),
  ]);

  return { errors: [], link: { joinPath: joinPath(token) } };
}

/**
 * Revokes one of the event's invites that isn't revoked yet. Organizers
 * only. An invite of another event, or one already revoked, is
 * invite_not_found and is not touched.
 */
export async function revokeInvite(
  _prevState: RevokeInviteState,
  formData: FormData,
): Promise<RevokeInviteState> {
  const { eventId } = await requireEventRole(formData.get("eventId"), [
    "ORGANIZER",
  ]);

  const form = parseRevokeInviteForm(formData);
  if (!form.ok) {
    return { errors: [{ code: form.error, path: [] }] };
  }

  // Scoped by eventId, so another event's invite ID matches nothing.
  const { count } = await db.invite.updateMany({
    where: { id: form.value.inviteId, eventId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (count === 0) {
    return { errors: [{ code: "invite_not_found", path: [] }] };
  }

  return { errors: [], revoked: true };
}

/**
 * Joins the signed-in user to the invite's event with the invite's role (and
 * team), then redirects to /events. Joining again with a role the user
 * holds writes nothing and redirects the same way. A refused overlap comes
 * back as its code; every unusable token is invite_invalid.
 *
 * The third authorization exception (docs/claude/security.md): it calls
 * requireUser(), not requireEventRole, because the user isn't a member yet.
 * The token's hash selects the one invite it acts on, and it writes only a
 * membership in that invite's event, with that invite's role and team.
 */
export async function acceptInvite(
  _prevState: AcceptInviteState,
  formData: FormData,
): Promise<AcceptInviteState> {
  const { userId } = await requireUser();

  const invite = await findJoinableInvite(formData.get("token"), new Date());
  if (!invite) {
    return { errors: [{ code: "invite_invalid", path: [] }] };
  }

  const memberships = await membershipsInEvent(userId, invite.eventId);
  const decision = decideJoin(memberships, invite.grant);
  if (!decision.ok) {
    return { errors: decision.errors };
  }

  if (decision.value === "join") {
    try {
      await db.eventMember.create({
        data: {
          eventId: invite.eventId,
          userId,
          role: invite.grant.role,
          teamId: invite.grant.role === "TEAM" ? invite.grant.teamId : null,
        },
        select: { id: true },
      });
    } catch (error) {
      // A double click: the first request already added this membership.
      if (!isUniqueViolation(error)) {
        throw error;
      }
    }
  }

  redirect("/events");
}
