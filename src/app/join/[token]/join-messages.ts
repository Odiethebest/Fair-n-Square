import type { AcceptInviteErrorCode } from "@/server/validation/invite-forms";

/**
 * Why a link can't be used. invite_invalid is one message for every bad
 * token, so the page never says whether a token exists.
 */
export const JOIN_ERROR_MESSAGES: Record<AcceptInviteErrorCode, string> = {
  invite_invalid:
    "This invite link doesn't work. It may have expired or been replaced, or part of it may be missing. Ask the organizer for a new link.",
  team_member_cannot_judge:
    "You're on a team in this event, so you can't also judge it.",
  judge_cannot_join_team:
    "You're a judge in this event, so you can't also join a team in it.",
  already_on_another_team: "You're already on another team in this event.",
};
