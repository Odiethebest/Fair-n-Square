import { describe, expect, it } from "vitest";
import {
  INVITE_TTL_DAYS,
  inviteExpiresAt,
  inviteState,
  type InviteState,
  type InviteValidity,
} from "@/domain/invites";

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = new Date("2026-12-05T18:30:00.000Z");

describe("inviteExpiresAt", () => {
  it("is INVITE_TTL_DAYS days after now", () => {
    expect(inviteExpiresAt(NOW)).toEqual(
      new Date(NOW.getTime() + INVITE_TTL_DAYS * DAY_MS),
    );
  });

  it("is 14 days after now by default, as decided on 2026-12-05", () => {
    expect(inviteExpiresAt(NOW).toISOString()).toBe("2026-12-19T18:30:00.000Z");
  });

  it("leaves the date it was given unchanged", () => {
    const now = new Date(NOW);
    inviteExpiresAt(now);
    expect(now).toEqual(NOW);
  });
});

describe("inviteState", () => {
  const expiresAt = new Date("2026-12-19T18:30:00.000Z");
  const revokedAt = new Date("2026-12-10T09:00:00.000Z");
  const before = new Date(expiresAt.getTime() - 1);
  const after = new Date(expiresAt.getTime() + 1);

  it.each<[string, InviteValidity, Date, InviteState]>([
    [
      "active up to 1 ms before it expires",
      { expiresAt, revokedAt: null },
      before,
      "active",
    ],
    [
      "expired at the exact expiry time",
      { expiresAt, revokedAt: null },
      expiresAt,
      "expired",
    ],
    [
      "expired after the expiry time",
      { expiresAt, revokedAt: null },
      after,
      "expired",
    ],
    [
      "revoked before it would expire",
      { expiresAt, revokedAt },
      before,
      "revoked",
    ],
    [
      "revoked, not expired, when it is both",
      { expiresAt, revokedAt },
      after,
      "revoked",
    ],
    [
      "revoked whatever the revocation time, even one later than now",
      { expiresAt, revokedAt: after },
      revokedAt,
      "revoked",
    ],
  ])("is %s", (_label, invite, now, expected) => {
    expect(inviteState(invite, now)).toBe(expected);
  });
});
