import { describe, expect, it } from "vitest";
import {
  decideJoin,
  INVITE_TTL_DAYS,
  inviteExpiresAt,
  inviteState,
  type JoinDecision,
  type JoinErrorCode,
  type JoinInvite,
  type JoinMembership,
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

describe("decideJoin", () => {
  const THIS_TEAM = "team_this";
  const OTHER_TEAM = "team_other";

  const ORGANIZER: JoinMembership = { role: "ORGANIZER", teamId: null };
  const JUDGE: JoinMembership = { role: "JUDGE", teamId: null };
  const ON_THIS_TEAM: JoinMembership = { role: "TEAM", teamId: THIS_TEAM };
  const ON_OTHER_TEAM: JoinMembership = { role: "TEAM", teamId: OTHER_TEAM };

  const JUDGE_INVITE: JoinInvite = { role: "JUDGE" };
  const TEAM_INVITE: JoinInvite = { role: "TEAM", teamId: THIS_TEAM };

  const JOIN: JoinDecision = { ok: true, value: "join" };
  const ALREADY_MEMBER: JoinDecision = { ok: true, value: "already_member" };
  function refused(...codes: JoinErrorCode[]): JoinDecision {
    return { ok: false, errors: codes.map((code) => ({ code, path: [] })) };
  }

  /**
   * Every set of non-organizer memberships a user can hold in one event,
   * including judge-and-team, which the rules forbid but the database allows
   * (the demo seed has it). Each set is tried with both invites.
   */
  type Row = [string, JoinMembership[], JoinInvite, JoinDecision];
  const rows: Row[] = [
    ["no role, judge invite", [], JUDGE_INVITE, JOIN],
    ["a judge, judge invite", [JUDGE], JUDGE_INVITE, ALREADY_MEMBER],
    [
      "on the invite's team, judge invite",
      [ON_THIS_TEAM],
      JUDGE_INVITE,
      refused("team_member_cannot_judge"),
    ],
    [
      "on another team, judge invite",
      [ON_OTHER_TEAM],
      JUDGE_INVITE,
      refused("team_member_cannot_judge"),
    ],
    [
      "a judge on the invite's team, judge invite",
      [JUDGE, ON_THIS_TEAM],
      JUDGE_INVITE,
      ALREADY_MEMBER,
    ],
    [
      "a judge on another team, judge invite",
      [ON_OTHER_TEAM, JUDGE],
      JUDGE_INVITE,
      ALREADY_MEMBER,
    ],

    ["no role, team invite", [], TEAM_INVITE, JOIN],
    [
      "a judge, team invite",
      [JUDGE],
      TEAM_INVITE,
      refused("judge_cannot_join_team"),
    ],
    [
      "on the invite's team, team invite",
      [ON_THIS_TEAM],
      TEAM_INVITE,
      ALREADY_MEMBER,
    ],
    [
      "on another team, team invite",
      [ON_OTHER_TEAM],
      TEAM_INVITE,
      refused("already_on_another_team"),
    ],
    [
      "a judge on the invite's team, team invite",
      [ON_THIS_TEAM, JUDGE],
      TEAM_INVITE,
      ALREADY_MEMBER,
    ],
    [
      "a judge on another team, team invite",
      [JUDGE, ON_OTHER_TEAM],
      TEAM_INVITE,
      refused("already_on_another_team", "judge_cannot_join_team"),
    ],
  ];

  describe("for a user who doesn't organize the event", () => {
    it.each(rows)("%s", (_label, memberships, invite, expected) => {
      expect(decideJoin(memberships, invite)).toEqual(expected);
    });
  });

  describe("for an organizer of the event, the same: organizing never blocks", () => {
    it.each(rows)("%s", (_label, memberships, invite, expected) => {
      expect(decideJoin([ORGANIZER, ...memberships], invite)).toEqual(expected);
    });
  });
});
