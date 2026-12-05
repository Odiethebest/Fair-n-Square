import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  INVITE_TTL_DAYS,
  MAX_TEAM_NAME_LENGTH,
  inviteState,
} from "@/domain/invites";
import { addTeam, createInvite, revokeInvite } from "@/server/actions/invites";
import { hashInviteToken } from "@/server/invite-token";
import { getInvitesPage } from "@/server/queries/invites";
import type {
  AddTeamState,
  CreateInviteState,
  RevokeInviteState,
} from "@/server/validation/invite-forms";
import {
  createEvent,
  createInvite as seedInvite,
  createMember,
  createTeam,
} from "../factories";
import { signInAs } from "./clerk-stub";
import { testDb } from "./test-db";

const ADD_TEAM_INITIAL: AddTeamState = { errors: [] };
const CREATE_INVITE_INITIAL: CreateInviteState = { errors: [] };
const REVOKE_INVITE_INITIAL: RevokeInviteState = { errors: [] };

/** What Next's real notFound() throws. */
const NOT_FOUND = { digest: "NEXT_HTTP_ERROR_FALLBACK;404" };

/** A link the actions return: the join page for one token. */
const JOIN_PATH = /^\/join\/([A-Za-z0-9_-]{43})$/;

const DAY_MS = 24 * 60 * 60 * 1000;
const TTL_MS = INVITE_TTL_DAYS * DAY_MS;

/**
 * Event A with an organizer, a judge, and team "Rocket" with a member; event
 * B with its own organizer and team "Comet".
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
  const team = await createTeam(testDb, { eventId: event.id, name: "Rocket" });
  const teamMember = await createMember(testDb, {
    eventId: event.id,
    role: "TEAM",
    teamId: team.id,
  });

  const otherEvent = await createEvent(testDb, { name: "Event B" });
  const otherOrganizer = await createMember(testDb, {
    eventId: otherEvent.id,
    role: "ORGANIZER",
  });
  const otherTeam = await createTeam(testDb, {
    eventId: otherEvent.id,
    name: "Comet",
  });

  return {
    event,
    organizer,
    judge,
    team,
    teamMember,
    otherEvent,
    otherOrganizer,
    otherTeam,
  };
}

/** The fields the add-team form submits. Leave `name` out to omit the field. */
function addTeamForm(eventId: string, name?: string): FormData {
  const data = new FormData();
  data.append("eventId", eventId);
  if (name !== undefined) {
    data.append("name", name);
  }
  return data;
}

/** The fields a create-invite button submits. */
function createInviteForm(
  eventId: string,
  role: string,
  teamId?: string,
): FormData {
  const data = new FormData();
  data.append("eventId", eventId);
  data.append("role", role);
  if (teamId !== undefined) {
    data.append("teamId", teamId);
  }
  return data;
}

/** The fields a Revoke button submits. */
function revokeInviteForm(eventId: string, inviteId: string): FormData {
  const data = new FormData();
  data.append("eventId", eventId);
  data.append("inviteId", inviteId);
  return data;
}

/** The token in a link the action returned. Assert the link's shape first. */
function tokenFrom(link: { joinPath: string } | undefined): string {
  const token =
    link === undefined ? undefined : JOIN_PATH.exec(link.joinPath)?.[1];
  if (token === undefined) {
    throw new Error(`no token in ${JSON.stringify(link)}`);
  }
  return token;
}

/** Every team and invite, so a test can show that a call changed nothing. */
async function snapshot() {
  return {
    teams: await testDb.team.findMany({ orderBy: { id: "asc" } }),
    invites: await testDb.invite.findMany({ orderBy: { id: "asc" } }),
  };
}

async function reloadInvite(id: string) {
  return testDb.invite.findUniqueOrThrow({ where: { id } });
}

let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  // requireEventRole logs each denial; keep the test output quiet.
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  warn.mockRestore();
});

describe("addTeam", () => {
  it("adds the team with one active TEAM link, stored only as its token's hash, and returns the link", async () => {
    const { event, organizer } = await seed();
    signInAs(organizer.userId);

    const result = await addTeam(
      ADD_TEAM_INITIAL,
      addTeamForm(event.id, "  Apollo  "),
    );

    expect(result).toEqual({
      errors: [],
      link: { joinPath: expect.stringMatching(JOIN_PATH), teamName: "Apollo" },
    });
    const token = tokenFrom(result.link);
    const team = await testDb.team.findFirstOrThrow({
      where: { eventId: event.id, name: "Apollo" },
    });
    const invites = await testDb.invite.findMany({
      where: { eventId: event.id },
    });
    expect(invites).toHaveLength(1);
    expect(invites[0]).toMatchObject({
      role: "TEAM",
      teamId: team.id,
      tokenHash: hashInviteToken(token),
      revokedAt: null,
    });
    expect(JSON.stringify(await snapshot())).not.toContain(token);
    expect(warn).not.toHaveBeenCalled();
  });

  it("makes the new link expire INVITE_TTL_DAYS after the call", async () => {
    const { event, organizer } = await seed();
    signInAs(organizer.userId);

    const before = Date.now();
    const result = await addTeam(
      ADD_TEAM_INITIAL,
      addTeamForm(event.id, "Apollo"),
    );
    const after = Date.now();

    expect(result).toEqual({
      errors: [],
      link: { joinPath: expect.stringMatching(JOIN_PATH), teamName: "Apollo" },
    });
    const invite = await testDb.invite.findUniqueOrThrow({
      where: { tokenHash: hashInviteToken(tokenFrom(result.link)) },
    });
    expect(invite.expiresAt.getTime()).toBeGreaterThanOrEqual(before + TTL_MS);
    expect(invite.expiresAt.getTime()).toBeLessThanOrEqual(after + TTL_MS);
  });

  it("allows the name of a team in another event", async () => {
    const { event, organizer } = await seed();
    signInAs(organizer.userId);

    expect(
      await addTeam(ADD_TEAM_INITIAL, addTeamForm(event.id, "Comet")),
    ).toEqual({
      errors: [],
      link: { joinPath: expect.stringMatching(JOIN_PATH), teamName: "Comet" },
    });
    expect(
      await testDb.team.count({ where: { eventId: event.id, name: "Comet" } }),
    ).toBe(1);
  });

  it.each([
    [
      "the name of a team in the event, in another case",
      " rOCKET ",
      "team_name_duplicate",
    ],
    ["a blank name", "   ", "team_name_required"],
    [
      "a name over the limit",
      "x".repeat(MAX_TEAM_NAME_LENGTH + 1),
      "team_name_too_long",
    ],
  ])(
    "saves nothing for %s and returns what was entered",
    async (_label, name, code) => {
      const { event, organizer } = await seed();
      signInAs(organizer.userId);
      const before = await snapshot();

      expect(
        await addTeam(ADD_TEAM_INITIAL, addTeamForm(event.id, name)),
      ).toEqual({ errors: [{ code, path: ["name"] }], entered: { name } });
      expect(await snapshot()).toEqual(before);
    },
  );

  it("returns invalid_request when the form has no name, and saves nothing", async () => {
    const { event, organizer } = await seed();
    signInAs(organizer.userId);
    const before = await snapshot();

    expect(await addTeam(ADD_TEAM_INITIAL, addTeamForm(event.id))).toEqual({
      errors: [{ code: "invalid_request", path: [] }],
    });
    expect(await snapshot()).toEqual(before);
  });
});

describe("createInvite", () => {
  it("replaces the judge link: revokes the active one and returns a new active one", async () => {
    const s = await seed();
    const oldLink = await seedInvite(testDb, {
      eventId: s.event.id,
      role: "JUDGE",
    });
    const teamLink = await seedInvite(testDb, {
      eventId: s.event.id,
      role: "TEAM",
      teamId: s.team.id,
    });
    const otherEventLink = await seedInvite(testDb, {
      eventId: s.otherEvent.id,
      role: "JUDGE",
    });
    signInAs(s.organizer.userId);

    const result = await createInvite(
      CREATE_INVITE_INITIAL,
      createInviteForm(s.event.id, "JUDGE"),
    );

    expect(result).toEqual({
      errors: [],
      link: { joinPath: expect.stringMatching(JOIN_PATH) },
    });
    const token = tokenFrom(result.link);
    const fresh = await testDb.invite.findUniqueOrThrow({
      where: { tokenHash: hashInviteToken(token) },
    });
    expect(fresh).toMatchObject({
      eventId: s.event.id,
      role: "JUDGE",
      teamId: null,
      revokedAt: null,
    });
    expect(inviteState(fresh, new Date())).toBe("active");
    expect((await reloadInvite(oldLink.invite.id)).revokedAt).not.toBeNull();
    expect(await reloadInvite(teamLink.invite.id)).toEqual(teamLink.invite);
    expect(await reloadInvite(otherEventLink.invite.id)).toEqual(
      otherEventLink.invite,
    );
    expect(JSON.stringify(await snapshot())).not.toContain(token);
  });

  it("replaces a team's link and leaves the other links alone", async () => {
    const s = await seed();
    const secondTeam = await createTeam(testDb, {
      eventId: s.event.id,
      name: "Apollo",
    });
    const oldLink = await seedInvite(testDb, {
      eventId: s.event.id,
      role: "TEAM",
      teamId: s.team.id,
    });
    const secondTeamLink = await seedInvite(testDb, {
      eventId: s.event.id,
      role: "TEAM",
      teamId: secondTeam.id,
    });
    const judgeLink = await seedInvite(testDb, {
      eventId: s.event.id,
      role: "JUDGE",
    });
    signInAs(s.organizer.userId);

    const result = await createInvite(
      CREATE_INVITE_INITIAL,
      createInviteForm(s.event.id, "TEAM", s.team.id),
    );

    expect(result).toEqual({
      errors: [],
      link: { joinPath: expect.stringMatching(JOIN_PATH) },
    });
    const fresh = await testDb.invite.findUniqueOrThrow({
      where: { tokenHash: hashInviteToken(tokenFrom(result.link)) },
    });
    expect(fresh).toMatchObject({
      eventId: s.event.id,
      role: "TEAM",
      teamId: s.team.id,
      revokedAt: null,
    });
    expect(inviteState(fresh, new Date())).toBe("active");
    expect((await reloadInvite(oldLink.invite.id)).revokedAt).not.toBeNull();
    expect(await reloadInvite(secondTeamLink.invite.id)).toEqual(
      secondTeamLink.invite,
    );
    expect(await reloadInvite(judgeLink.invite.id)).toEqual(judgeLink.invite);
  });

  it("returns invalid_request for a team in another event and writes nothing", async () => {
    const s = await seed();
    await seedInvite(testDb, {
      eventId: s.otherEvent.id,
      role: "TEAM",
      teamId: s.otherTeam.id,
    });
    signInAs(s.organizer.userId);
    const before = await snapshot();

    expect(
      await createInvite(
        CREATE_INVITE_INITIAL,
        createInviteForm(s.event.id, "TEAM", s.otherTeam.id),
      ),
    ).toEqual({ errors: [{ code: "invalid_request", path: [] }] });
    expect(await snapshot()).toEqual(before);
  });

  it("returns invalid_request for an organizer invite and writes nothing", async () => {
    const { event, organizer } = await seed();
    signInAs(organizer.userId);
    const before = await snapshot();

    expect(
      await createInvite(
        CREATE_INVITE_INITIAL,
        createInviteForm(event.id, "ORGANIZER"),
      ),
    ).toEqual({ errors: [{ code: "invalid_request", path: [] }] });
    expect(await snapshot()).toEqual(before);
  });
});

describe("revokeInvite", () => {
  it("revokes an active invite of the event and leaves the others alone", async () => {
    const s = await seed();
    const target = await seedInvite(testDb, {
      eventId: s.event.id,
      role: "JUDGE",
    });
    const teamLink = await seedInvite(testDb, {
      eventId: s.event.id,
      role: "TEAM",
      teamId: s.team.id,
    });
    signInAs(s.organizer.userId);

    const before = Date.now();
    const result = await revokeInvite(
      REVOKE_INVITE_INITIAL,
      revokeInviteForm(s.event.id, target.invite.id),
    );
    const after = Date.now();

    expect(result).toEqual({ errors: [], revoked: true });
    const revokedAt = (await reloadInvite(target.invite.id)).revokedAt;
    expect(revokedAt?.getTime()).toBeGreaterThanOrEqual(before);
    expect(revokedAt?.getTime()).toBeLessThanOrEqual(after);
    expect(await reloadInvite(teamLink.invite.id)).toEqual(teamLink.invite);
  });

  it("returns invite_not_found for another event's invite and leaves it alone", async () => {
    const s = await seed();
    const otherEventLink = await seedInvite(testDb, {
      eventId: s.otherEvent.id,
      role: "JUDGE",
    });
    signInAs(s.organizer.userId);

    expect(
      await revokeInvite(
        REVOKE_INVITE_INITIAL,
        revokeInviteForm(s.event.id, otherEventLink.invite.id),
      ),
    ).toEqual({ errors: [{ code: "invite_not_found", path: [] }] });
    expect(await reloadInvite(otherEventLink.invite.id)).toEqual(
      otherEventLink.invite,
    );
  });

  it("returns invite_not_found for an invite already revoked and keeps when it was revoked", async () => {
    const s = await seed();
    const revoked = await seedInvite(testDb, {
      eventId: s.event.id,
      role: "JUDGE",
      revokedAt: new Date("2026-12-01T12:00:00.000Z"),
    });
    signInAs(s.organizer.userId);

    expect(
      await revokeInvite(
        REVOKE_INVITE_INITIAL,
        revokeInviteForm(s.event.id, revoked.invite.id),
      ),
    ).toEqual({ errors: [{ code: "invite_not_found", path: [] }] });
    expect(await reloadInvite(revoked.invite.id)).toEqual(revoked.invite);
  });
});

describe("getInvitesPage", () => {
  it("returns the newest judge link and each team's newest link, teams in the order added, and no token hash", async () => {
    const s = await seed();
    const now = Date.now();
    const future = new Date(now + DAY_MS);
    const past = new Date(now - DAY_MS);
    const t = (minutes: number) => new Date(Date.UTC(2026, 11, 1, 10, minutes));

    // Teams added Zephyr, Apollo, Mango: neither alphabetical nor by ID.
    await testDb.team.update({
      where: { id: s.team.id },
      data: { createdAt: t(30) },
    });
    const zephyr = await createTeam(testDb, {
      eventId: s.event.id,
      name: "Zephyr",
      createdAt: t(0),
    });
    const apollo = await createTeam(testDb, {
      eventId: s.event.id,
      name: "Apollo",
      createdAt: t(10),
    });
    const mango = await createTeam(testDb, {
      eventId: s.event.id,
      name: "Mango",
      createdAt: t(20),
    });

    await seedInvite(testDb, {
      eventId: s.event.id,
      role: "JUDGE",
      revokedAt: new Date(now - 2 * DAY_MS),
      createdAt: t(1),
    });
    const judgeLink = await seedInvite(testDb, {
      eventId: s.event.id,
      role: "JUDGE",
      expiresAt: future,
      createdAt: t(2),
    });
    // Zephyr's newest link has expired; Apollo's newest was revoked.
    await seedInvite(testDb, {
      eventId: s.event.id,
      role: "TEAM",
      teamId: zephyr.id,
      revokedAt: new Date(now - 3 * DAY_MS),
      createdAt: t(3),
    });
    const zephyrLink = await seedInvite(testDb, {
      eventId: s.event.id,
      role: "TEAM",
      teamId: zephyr.id,
      expiresAt: past,
      createdAt: t(4),
    });
    await seedInvite(testDb, {
      eventId: s.event.id,
      role: "TEAM",
      teamId: apollo.id,
      expiresAt: future,
      createdAt: t(5),
    });
    const apolloLink = await seedInvite(testDb, {
      eventId: s.event.id,
      role: "TEAM",
      teamId: apollo.id,
      expiresAt: future,
      revokedAt: past,
      createdAt: t(6),
    });
    const rocketLink = await seedInvite(testDb, {
      eventId: s.event.id,
      role: "TEAM",
      teamId: s.team.id,
      expiresAt: future,
      createdAt: t(7),
    });
    // Newer than every invite in event A, so it shows if the query leaks.
    await seedInvite(testDb, {
      eventId: s.otherEvent.id,
      role: "JUDGE",
      createdAt: t(50),
    });
    await seedInvite(testDb, {
      eventId: s.otherEvent.id,
      role: "TEAM",
      teamId: s.otherTeam.id,
      createdAt: t(51),
    });
    signInAs(s.organizer.userId);

    const page = await getInvitesPage(s.event.id);

    expect(page).toEqual({
      id: s.event.id,
      name: "Event A",
      judgeLink: {
        inviteId: judgeLink.invite.id,
        state: "active",
        expiresAt: future,
      },
      teams: [
        {
          id: zephyr.id,
          name: "Zephyr",
          link: {
            inviteId: zephyrLink.invite.id,
            state: "expired",
            expiresAt: past,
          },
        },
        {
          id: apollo.id,
          name: "Apollo",
          link: {
            inviteId: apolloLink.invite.id,
            state: "revoked",
            expiresAt: future,
          },
        },
        { id: mango.id, name: "Mango", link: null },
        {
          id: s.team.id,
          name: "Rocket",
          link: {
            inviteId: rocketLink.invite.id,
            state: "active",
            expiresAt: future,
          },
        },
      ],
    });
    const serialized = JSON.stringify(page);
    for (const invite of await testDb.invite.findMany()) {
      expect(serialized).not.toContain(invite.tokenHash);
    }
    expect(warn).not.toHaveBeenCalled();
  });

  it("returns no judge link before the first one is created", async () => {
    const { event, organizer, team } = await seed();
    signInAs(organizer.userId);

    expect(await getInvitesPage(event.id)).toEqual({
      id: event.id,
      name: "Event A",
      judgeLink: null,
      teams: [{ id: team.id, name: "Rocket", link: null }],
    });
  });
});

type Seed = Awaited<ReturnType<typeof seed>> & { inviteId: string };

/** Each organizer-only call, asked for something an organizer could do. */
const OPERATIONS: { name: string; call: (s: Seed) => Promise<unknown> }[] = [
  {
    name: "addTeam",
    call: (s) => addTeam(ADD_TEAM_INITIAL, addTeamForm(s.event.id, "Apollo")),
  },
  {
    name: "createInvite",
    call: (s) =>
      createInvite(
        CREATE_INVITE_INITIAL,
        createInviteForm(s.event.id, "TEAM", s.team.id),
      ),
  },
  {
    name: "revokeInvite",
    call: (s) =>
      revokeInvite(
        REVOKE_INVITE_INITIAL,
        revokeInviteForm(s.event.id, s.inviteId),
      ),
  },
  { name: "getInvitesPage", call: (s) => getInvitesPage(s.event.id) },
];

const OUTSIDERS: [string, (s: Seed) => string][] = [
  ["a judge of the event", (s) => s.judge.userId],
  ["a team member of the event", (s) => s.teamMember.userId],
  ["a signed-in user who isn't a member", () => "user_not_a_member"],
  ["an organizer of another event", (s) => s.otherOrganizer.userId],
];

describe.each(OPERATIONS)(
  "$name rejects everyone but the event's organizers",
  ({ call }) => {
    /** The usual seed plus an active team link in event A. */
    async function seedWithInvite(): Promise<Seed> {
      const s = await seed();
      const { invite } = await seedInvite(testDb, {
        eventId: s.event.id,
        role: "TEAM",
        teamId: s.team.id,
      });
      return { ...s, inviteId: invite.id };
    }

    it.each(OUTSIDERS)(
      "rejects %s with a 404 and changes nothing",
      async (_label, userOf) => {
        const s = await seedWithInvite();
        const before = await snapshot();
        signInAs(userOf(s));

        await expect(call(s)).rejects.toMatchObject(NOT_FOUND);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(JSON.parse(String(warn.mock.calls[0]?.[0]))).toMatchObject({
          msg: "authz_denied",
          reason: "missing_role",
          eventId: s.event.id,
        });
        expect(await snapshot()).toEqual(before);
      },
    );

    it("rejects a signed-out caller and changes nothing", async () => {
      const s = await seedWithInvite();
      const before = await snapshot();

      await expect(call(s)).rejects.toThrow("test stub: signed out");
      expect(await snapshot()).toEqual(before);
    });
  },
);
