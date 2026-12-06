import { describe, expect, it } from "vitest";
import {
  createLinkLabel,
  describeLink,
  formatUtc,
} from "@/app/events/[eventId]/manage/invites/link-status";

const EXPIRES_AT = new Date("2026-12-19T18:30:00.000Z");

describe("formatUtc", () => {
  it("formats the time in UTC and says so", () => {
    // \s also matches the narrow no-break space some ICU versions put before PM.
    expect(formatUtc(EXPIRES_AT)).toMatch(/^Dec 19, 2026, 6:30\sPM UTC$/);
  });
});

describe("describeLink", () => {
  it("says when there is no link", () => {
    expect(describeLink(null)).toBe("No link yet");
  });

  it("gives an active link's expiry", () => {
    expect(
      describeLink({ inviteId: "i", state: "active", expiresAt: EXPIRES_AT }),
    ).toBe(`Active until ${formatUtc(EXPIRES_AT)}`);
  });

  it("gives when an expired link stopped working", () => {
    expect(
      describeLink({ inviteId: "i", state: "expired", expiresAt: EXPIRES_AT }),
    ).toBe(`Expired ${formatUtc(EXPIRES_AT)}`);
  });

  it("says a revoked link is revoked, whatever its expiry", () => {
    expect(
      describeLink({ inviteId: "i", state: "revoked", expiresAt: EXPIRES_AT }),
    ).toBe("Revoked");
  });
});

describe("createLinkLabel", () => {
  it.each([
    [null, "Create link"],
    [{ state: "active" as const }, "Replace link"],
    [{ state: "expired" as const }, "Create new link"],
    [{ state: "revoked" as const }, "Create new link"],
  ])("labels the button for %o as %s", (link, label) => {
    expect(
      createLinkLabel(
        link === null
          ? null
          : { inviteId: "i", expiresAt: EXPIRES_AT, state: link.state },
      ),
    ).toBe(label);
  });
});
