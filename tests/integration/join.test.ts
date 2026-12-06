import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { acceptInvite } from "@/server/actions/invites";
import { hashInviteToken } from "@/server/invite-token";
import { listMyEvents } from "@/server/queries/events";
import { getInvitePreview } from "@/server/queries/invites";
import type { AcceptInviteState } from "@/server/validation/invite-forms";
import {
  createEvent,
  createInvite,
  createMember,
  createTeam,
} from "../factories";
import { signInAs } from "./clerk-stub";
import { testDb } from "./test-db";

const INITIAL_STATE: AcceptInviteState = { errors: [] };

/** What Next's real redirect() puts in the error it throws. */
const REDIRECT_TO_EVENTS = /^NEXT_REDIRECT;[a-z]+;\/events;307;$/;

const INVITE_INVALID_PREVIEW = { ok: false, error: "invite_invalid" };
const INVITE_INVALID_STATE = {
  errors: [{ code: "invite_invalid", path: [] }],
};

const NEW_USER = "user_opens_link";
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Event A with an organizer, a judge, team "Rocket" with a member, and team
 * "Apollo"; a judge link and a link for each team. Event B with a judge.
 */
async function seed() {
  const event = await createEvent(testDb, { name: "Event A" });
  const organizer = await createMember(testDb, {
    eventId: event.id,
    role: "ORGANIZER",
  });
  const judge = await createMember(testDb, {
    eventId: event.id,
    role: "JUDGE",
  });
  const rocket = await createTeam(testDb, {
    eventId: event.id,
    name: "Rocket",
  });
  const rocketMember = await createMember(testDb, {
    eventId: event.id,
    role: "TEAM",
    teamId: rocket.id,
  });
  const apollo = await createTeam(testDb, {
    eventId: event.id,
    name: "Apollo",
  });
  const judgeLink = await createInvite(testDb, {
    eventId: event.id,
    role: "JUDGE",
  });
  const rocketLink = await createInvite(testDb, {
    eventId: event.id,
    role: "TEAM",
    teamId: rocket.id,
  });
  const apolloLink = await createInvite(testDb, {
    eventId: event.id,
    role: "TEAM",
    teamId: apollo.id,
  });

  const otherEvent = await createEvent(testDb, { name: "Event B" });
  const otherJudge = await createMember(testDb, {
    eventId: otherEvent.id,
    role: "JUDGE",
  });

  return {
    event,
    organizer,
    judge,
    rocket,
    rocketMember,
    apollo,
    judgeLink,
    rocketLink,
    apolloLink,
    otherJudge,
  };
}

/**
 * Each kind of token that must not work, all answered the same way. The
 * unknown token has the right shape but no invite.
 */
async function badTokens(eventId: string, teamId: string) {
  const expired = await createInvite(testDb, {
    eventId,
    role: "JUDGE",
    expiresAt: new Date(Date.now() - DAY_MS),
  });
  const revoked = await createInvite(testDb, {
    eventId,
    role: "TEAM",
    teamId,
    revokedAt: new Date(Date.now() - DAY_MS),
  });
  return {
    unknown: "A".repeat(43),
    expired: expired.token,
    revoked: revoked.token,
    malformed: "not-a-token",
  };
}

type BadTokenKind = keyof Awaited<ReturnType<typeof badTokens>>;
const BAD_TOKEN_KINDS: BadTokenKind[] = [
  "unknown",
  "expired",
  "revoked",
  "malformed",
];

/** The field the join form submits. Leave `token` out to omit the field. */
function joinForm(token?: string): FormData {
  const data = new FormData();
  if (token !== undefined) {
    data.append("token", token);
  }
  return data;
}

/** Every row joining could touch, so a test can show nothing was written. */
async function snapshot() {
  return {
    members: await testDb.eventMember.findMany({ orderBy: { id: "asc" } }),
    teams: await testDb.team.findMany({ orderBy: { id: "asc" } }),
    invites: await testDb.invite.findMany({ orderBy: { id: "asc" } }),
  };
}

async function membershipsOf(userId: string, eventId: string) {
  return testDb.eventMember.findMany({
    where: { userId, eventId },
    select: { role: true, teamId: true },
    orderBy: { role: "asc" },
  });
}

/** Asserts that `call` ended in redirect("/events"). */
async function expectRedirectToEvents(call: Promise<unknown>) {
  await expect(call).rejects.toMatchObject({
    digest: expect.stringMatching(REDIRECT_TO_EVENTS),
  });
}

/** The console methods other than warn, watched so no token leaks there. */
const OTHER_CONSOLE_METHODS = ["log", "info", "error", "debug"] as const;
let warn: ReturnType<typeof vi.spyOn>;
let consoleSpies: ReturnType<typeof vi.spyOn>[] = [];

beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  consoleSpies = [
    warn,
    ...OTHER_CONSOLE_METHODS.map((method) =>
      vi.spyOn(console, method).mockImplementation(() => {}),
    ),
  ];
});

afterEach(() => {
  for (const spy of consoleSpies) {
    spy.mockRestore();
  }
});

/** Everything written to the console during the test, as one string. */
function consoleOutput(): string {
  return JSON.stringify(consoleSpies.map((spy) => spy.mock.calls));
}

/**
 * The one log line a rejected token gets: the reason, and never the token,
 * its hash, or the user ID.
 */
function expectRejectionLogged(reason: string, token: string, userId: string) {
  expect(warn).toHaveBeenCalledTimes(1);
  expect(JSON.parse(String(warn.mock.calls[0]?.[0]))).toEqual({
    msg: "invite_rejected",
    reason,
  });
  const output = consoleOutput();
  expect(output).not.toContain(token);
  expect(output).not.toContain(hashInviteToken(token));
  expect(output).not.toContain(userId);
}

describe("getInvitePreview", () => {
  it("shows a non-member what the judge link grants, and writes nothing", async () => {
    const s = await seed();
    const before = await snapshot();
    signInAs(NEW_USER);

    expect(await getInvitePreview(s.judgeLink.token)).toEqual({
      ok: true,
      eventName: "Event A",
      role: "JUDGE",
      teamName: null,
      decision: { ok: true, value: "join" },
    });
    expect(await snapshot()).toEqual(before);
    expect(consoleOutput()).not.toContain(s.judgeLink.token);
  });

  it("shows a team link with its team's name", async () => {
    const s = await seed();
    signInAs(NEW_USER);

    expect(await getInvitePreview(s.rocketLink.token)).toEqual({
      ok: true,
      eventName: "Event A",
      role: "TEAM",
      teamName: "Rocket",
      decision: { ok: true, value: "join" },
    });
  });

  it("tells a member who already holds the role", async () => {
    const s = await seed();
    signInAs(s.rocketMember.userId);

    expect(await getInvitePreview(s.rocketLink.token)).toMatchObject({
      ok: true,
      decision: { ok: true, value: "already_member" },
    });
  });

  it("tells a team member they can't also judge", async () => {
    const s = await seed();
    signInAs(s.rocketMember.userId);

    expect(await getInvitePreview(s.judgeLink.token)).toMatchObject({
      ok: true,
      role: "JUDGE",
      decision: {
        ok: false,
        errors: [{ code: "team_member_cannot_judge", path: [] }],
      },
    });
  });

  it.each(BAD_TOKEN_KINDS)(
    "answers the %s token with invite_invalid, writes nothing, and logs no token",
    async (kind) => {
      const s = await seed();
      const token = (await badTokens(s.event.id, s.rocket.id))[kind];
      const before = await snapshot();
      signInAs(NEW_USER);

      expect(await getInvitePreview(token)).toEqual(INVITE_INVALID_PREVIEW);
      expect(await snapshot()).toEqual(before);
      expectRejectionLogged(kind, token, NEW_USER);
    },
  );

  it("treats an organizer invite in the database as invalid", async () => {
    const s = await seed();
    const token = "B".repeat(43);
    await testDb.invite.create({
      data: {
        eventId: s.event.id,
        role: "ORGANIZER",
        tokenHash: hashInviteToken(token),
        expiresAt: new Date(Date.now() + DAY_MS),
      },
    });
    signInAs(NEW_USER);

    expect(await getInvitePreview(token)).toEqual(INVITE_INVALID_PREVIEW);
    expectRejectionLogged("unsupported_role", token, NEW_USER);
  });

  it("rejects a signed-out caller", async () => {
    const s = await seed();

    await expect(getInvitePreview(s.judgeLink.token)).rejects.toThrow(
      "test stub: signed out",
    );
  });
});

describe("acceptInvite", () => {
  it("lets a non-member join as a judge, shows the event in /events, and redirects there", async () => {
    const s = await seed();
    signInAs(NEW_USER);

    await expectRedirectToEvents(
      acceptInvite(INITIAL_STATE, joinForm(s.judgeLink.token)),
    );

    expect(await membershipsOf(NEW_USER, s.event.id)).toEqual([
      { role: "JUDGE", teamId: null },
    ]);
    expect(await listMyEvents()).toEqual([
      {
        id: s.event.id,
        name: "Event A",
        status: "DRAFT",
        roles: ["JUDGE"],
        canManage: false,
      },
    ]);
  });

  it("lets a non-member join a team with its link", async () => {
    const s = await seed();
    signInAs(NEW_USER);

    await expectRedirectToEvents(
      acceptInvite(INITIAL_STATE, joinForm(s.rocketLink.token)),
    );

    expect(await membershipsOf(NEW_USER, s.event.id)).toEqual([
      { role: "TEAM", teamId: s.rocket.id },
    ]);
    expect(await listMyEvents()).toMatchObject([
      { id: s.event.id, roles: ["TEAM"] },
    ]);
  });

  it("keeps a team link working for the team's other members", async () => {
    const s = await seed();
    const linkBefore = await testDb.invite.findUniqueOrThrow({
      where: { id: s.rocketLink.invite.id },
    });
    signInAs(NEW_USER);

    await expectRedirectToEvents(
      acceptInvite(INITIAL_STATE, joinForm(s.rocketLink.token)),
    );

    expect(
      await testDb.eventMember.count({
        where: { eventId: s.event.id, role: "TEAM", teamId: s.rocket.id },
      }),
    ).toBe(2);
    expect(
      await testDb.invite.findUniqueOrThrow({
        where: { id: s.rocketLink.invite.id },
      }),
    ).toEqual(linkBefore);
  });

  it.each([
    ["a judge", "judgeLink", "JUDGE"],
    ["a team member", "rocketLink", "TEAM"],
  ] as const)(
    "lets an organizer also join as %s",
    async (_label, link, role) => {
      const s = await seed();
      signInAs(s.organizer.userId);

      await expectRedirectToEvents(
        acceptInvite(INITIAL_STATE, joinForm(s[link].token)),
      );

      expect(await listMyEvents()).toEqual([
        {
          id: s.event.id,
          name: "Event A",
          status: "DRAFT",
          roles: ["ORGANIZER", role],
          canManage: true,
        },
      ]);
    },
  );

  it("lets a judge of another event join this event's team", async () => {
    const s = await seed();
    signInAs(s.otherJudge.userId);

    await expectRedirectToEvents(
      acceptInvite(INITIAL_STATE, joinForm(s.rocketLink.token)),
    );

    expect(await membershipsOf(s.otherJudge.userId, s.event.id)).toEqual([
      { role: "TEAM", teamId: s.rocket.id },
    ]);
  });

  it.each([
    ["the judge link", "judgeLink"],
    ["a team link", "rocketLink"],
  ] as const)(
    "leaves one membership when the same user joins twice with %s",
    async (_label, link) => {
      const s = await seed();
      signInAs(NEW_USER);

      await expectRedirectToEvents(
        acceptInvite(INITIAL_STATE, joinForm(s[link].token)),
      );
      const afterFirst = await snapshot();
      await expectRedirectToEvents(
        acceptInvite(INITIAL_STATE, joinForm(s[link].token)),
      );

      expect(await snapshot()).toEqual(afterFirst);
      expect(await membershipsOf(NEW_USER, s.event.id)).toHaveLength(1);
    },
  );

  it("redirects an existing judge who opens the judge link without writing", async () => {
    const s = await seed();
    const before = await snapshot();
    signInAs(s.judge.userId);

    await expectRedirectToEvents(
      acceptInvite(INITIAL_STATE, joinForm(s.judgeLink.token)),
    );
    expect(await snapshot()).toEqual(before);
  });

  it.each([
    [
      "a team member who opens the judge link",
      "rocketMember",
      "judgeLink",
      "team_member_cannot_judge",
    ],
    [
      "a judge who opens a team link",
      "judge",
      "rocketLink",
      "judge_cannot_join_team",
    ],
    [
      "a member of another team who opens a team link",
      "rocketMember",
      "apolloLink",
      "already_on_another_team",
    ],
  ] as const)(
    "refuses %s and writes nothing",
    async (_label, who, link, code) => {
      const s = await seed();
      const before = await snapshot();
      signInAs(s[who].userId);

      expect(
        await acceptInvite(INITIAL_STATE, joinForm(s[link].token)),
      ).toEqual({ errors: [{ code, path: [] }] });
      expect(await snapshot()).toEqual(before);
    },
  );

  it.each(BAD_TOKEN_KINDS)(
    "answers the %s token with invite_invalid, writes nothing, and logs no token",
    async (kind) => {
      const s = await seed();
      const token = (await badTokens(s.event.id, s.rocket.id))[kind];
      const before = await snapshot();
      signInAs(NEW_USER);

      expect(await acceptInvite(INITIAL_STATE, joinForm(token))).toEqual(
        INVITE_INVALID_STATE,
      );
      expect(await snapshot()).toEqual(before);
      expectRejectionLogged(kind, token, NEW_USER);
    },
  );

  it("answers a form with no token with invite_invalid and writes nothing", async () => {
    await seed();
    const before = await snapshot();
    signInAs(NEW_USER);

    expect(await acceptInvite(INITIAL_STATE, joinForm())).toEqual(
      INVITE_INVALID_STATE,
    );
    expect(await snapshot()).toEqual(before);
  });

  it("never grants the organizer role, even for an organizer invite in the database", async () => {
    const s = await seed();
    const token = "B".repeat(43);
    await testDb.invite.create({
      data: {
        eventId: s.event.id,
        role: "ORGANIZER",
        tokenHash: hashInviteToken(token),
        expiresAt: new Date(Date.now() + DAY_MS),
      },
    });
    const before = await snapshot();
    signInAs(NEW_USER);

    expect(await acceptInvite(INITIAL_STATE, joinForm(token))).toEqual(
      INVITE_INVALID_STATE,
    );
    expect(await snapshot()).toEqual(before);
    expectRejectionLogged("unsupported_role", token, NEW_USER);
  });

  it("rejects a signed-out caller and writes nothing", async () => {
    const s = await seed();
    const before = await snapshot();

    await expect(
      acceptInvite(INITIAL_STATE, joinForm(s.judgeLink.token)),
    ).rejects.toThrow("test stub: signed out");
    expect(await snapshot()).toEqual(before);
  });
});
