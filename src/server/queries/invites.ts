import type { InviteState } from "@/domain/invites";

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

// RED stub (#42): replaced in the GREEN commit.
export async function getInvitesPage(
  _eventId: unknown,
): Promise<InvitesPageDto> {
  return { id: "", name: "", judgeLink: null, teams: [] };
}
