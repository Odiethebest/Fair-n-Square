import type { InviteState } from "@/domain/invites";

/** What the page knows about a target's newest link. */
export type LinkSummary = {
  inviteId: string;
  state: InviteState;
  expiresAt: Date;
} | null;

/**
 * Formatted in UTC and labeled so, because the page renders on the server,
 * which doesn't know the reader's time zone.
 */
const UTC_FORMAT = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export function formatUtc(date: Date): string {
  return `${UTC_FORMAT.format(date)} UTC`;
}

/** One line about a link's state, for the organizer. */
export function describeLink(link: LinkSummary): string {
  if (link === null) {
    return "No link yet";
  }
  switch (link.state) {
    case "active":
      return `Active until ${formatUtc(link.expiresAt)}`;
    case "expired":
      return `Expired ${formatUtc(link.expiresAt)}`;
    case "revoked":
      return "Revoked";
  }
}

/** The create button's text: replacing an active link differs from making one. */
export function createLinkLabel(link: LinkSummary): string {
  if (link === null) {
    return "Create link";
  }
  return link.state === "active" ? "Replace link" : "Create new link";
}
