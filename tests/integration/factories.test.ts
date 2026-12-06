import { describe, expect, it } from "vitest";
import { INVITE_TTL_DAYS } from "@/domain/invites";
import {
  DEFAULT_JUDGES_PER_TEAM,
  DEFAULT_SCALE_MAX,
  DEFAULT_SCALE_MIN,
  TOTAL_WEIGHT,
} from "@/domain/rubric";
import { hashInviteToken } from "@/server/invite-token";
import {
  createAssignment,
  createConflict,
  createEvent,
  createInvite,
  createMember,
  createTeam,
} from "../factories";
import { testDb } from "./test-db";

async function storedEvent(id: string) {
  return testDb.event.findUniqueOrThrow({
    where: { id },
    include: { criteria: { orderBy: { position: "asc" } } },
  });
}

/** An event with one team and one judge, for the assignment and conflict tests. */
async function eventWithJudgeAndTeam() {
  const event = await createEvent(testDb);
  const team = await createTeam(testDb, { eventId: event.id });
  const judge = await createMember(testDb, {
    eventId: event.id,
    role: "JUDGE",
  });
  return { event, team, judge };
}

describe("createEvent", () => {
  it("persists a draft event with the default settings and rubric", async () => {
    const event = await createEvent(testDb);

    const stored = await storedEvent(event.id);
    expect(stored).toMatchObject({
      name: event.name,
      status: "DRAFT",
      judgesPerTeam: DEFAULT_JUDGES_PER_TEAM,
      scaleMin: DEFAULT_SCALE_MIN,
      scaleMax: DEFAULT_SCALE_MAX,
    });
    expect(stored.criteria.map((c) => c.position)).toEqual([0, 1]);
    expect(stored.criteria.reduce((sum, c) => sum + c.weight, 0)).toBe(
      TOTAL_WEIGHT,
    );
    expect(event.criteria.map((c) => c.id)).toEqual(
      stored.criteria.map((c) => c.id),
    );
  });

  it("applies overrides, keeping the criteria in the order given", async () => {
    const event = await createEvent(testDb, {
      name: "Demo Day",
      status: "JUDGING",
      judgesPerTeam: 2,
      scaleMin: 0,
      scaleMax: 5,
      criteria: [
        { name: "Pitch", weight: 40 },
        { name: "Design", weight: 30 },
        { name: "Code", weight: 30 },
      ],
    });

    const stored = await storedEvent(event.id);
    expect(stored).toMatchObject({
      name: "Demo Day",
      status: "JUDGING",
      judgesPerTeam: 2,
      scaleMin: 0,
      scaleMax: 5,
    });
    expect(
      stored.criteria.map(({ name, weight, position }) => ({
        name,
        weight,
        position,
      })),
    ).toEqual([
      { name: "Pitch", weight: 40, position: 0 },
      { name: "Design", weight: 30, position: 1 },
      { name: "Code", weight: 30, position: 2 },
    ]);
  });
});

describe("createTeam", () => {
  it("persists teams with unique default names in one event", async () => {
    const event = await createEvent(testDb);
    const first = await createTeam(testDb, { eventId: event.id });
    const second = await createTeam(testDb, { eventId: event.id });

    const stored = await testDb.team.findMany({
      where: { eventId: event.id },
      orderBy: { createdAt: "asc" },
    });
    expect(stored.map((t) => t.id).sort()).toEqual(
      [first.id, second.id].sort(),
    );
    expect(first.name).not.toBe(second.name);
    expect(stored[0]).toMatchObject({
      description: null,
      tableNumber: null,
      demoUrl: null,
    });
  });

  it("applies overrides", async () => {
    const event = await createEvent(testDb);
    const team = await createTeam(testDb, {
      eventId: event.id,
      name: "Rocket",
      description: "A launch planner",
      tableNumber: "B4",
      demoUrl: "https://example.com/rocket",
    });

    expect(
      await testDb.team.findUniqueOrThrow({ where: { id: team.id } }),
    ).toMatchObject({
      eventId: event.id,
      name: "Rocket",
      description: "A launch planner",
      tableNumber: "B4",
      demoUrl: "https://example.com/rocket",
    });
  });

  it("sets the creation time when given one", async () => {
    const event = await createEvent(testDb);
    const createdAt = new Date("2026-12-01T10:00:00.000Z");
    const team = await createTeam(testDb, { eventId: event.id, createdAt });

    expect(
      (await testDb.team.findUniqueOrThrow({ where: { id: team.id } }))
        .createdAt,
    ).toEqual(createdAt);
  });
});

describe("createInvite", () => {
  it("persists an active judge invite by its token's hash only", async () => {
    const event = await createEvent(testDb);
    const before = Date.now();
    const { invite, token } = await createInvite(testDb, {
      eventId: event.id,
      role: "JUDGE",
    });
    const after = Date.now();

    const stored = await testDb.invite.findUniqueOrThrow({
      where: { id: invite.id },
    });
    expect(stored).toMatchObject({
      eventId: event.id,
      role: "JUDGE",
      teamId: null,
      tokenHash: hashInviteToken(token),
      revokedAt: null,
    });
    expect(JSON.stringify(stored)).not.toContain(token);
    const ttl = INVITE_TTL_DAYS * 24 * 60 * 60 * 1000;
    expect(stored.expiresAt.getTime()).toBeGreaterThanOrEqual(before + ttl);
    expect(stored.expiresAt.getTime()).toBeLessThanOrEqual(after + ttl);
  });

  it("applies overrides, with the team for a TEAM invite", async () => {
    const { event, team } = await eventWithJudgeAndTeam();
    const expiresAt = new Date("2026-12-02T10:00:00.000Z");
    const revokedAt = new Date("2026-12-01T12:00:00.000Z");
    const createdAt = new Date("2026-12-01T10:00:00.000Z");
    const { invite } = await createInvite(testDb, {
      eventId: event.id,
      role: "TEAM",
      teamId: team.id,
      expiresAt,
      revokedAt,
      createdAt,
    });

    expect(
      await testDb.invite.findUniqueOrThrow({ where: { id: invite.id } }),
    ).toMatchObject({
      role: "TEAM",
      teamId: team.id,
      expiresAt,
      revokedAt,
      createdAt,
    });
  });

  it("gives each invite its own token", async () => {
    const event = await createEvent(testDb);
    const first = await createInvite(testDb, {
      eventId: event.id,
      role: "JUDGE",
    });
    const second = await createInvite(testDb, {
      eventId: event.id,
      role: "JUDGE",
    });

    expect(first.token).not.toBe(second.token);
  });
});

describe("createMember", () => {
  it("persists each role, with a team only for TEAM members", async () => {
    const event = await createEvent(testDb);
    const team = await createTeam(testDb, { eventId: event.id });
    const organizer = await createMember(testDb, {
      eventId: event.id,
      role: "ORGANIZER",
    });
    const judge = await createMember(testDb, {
      eventId: event.id,
      role: "JUDGE",
    });
    const teamMember = await createMember(testDb, {
      eventId: event.id,
      role: "TEAM",
      teamId: team.id,
    });

    const stored = await testDb.eventMember.findMany({
      where: { eventId: event.id },
    });
    const byId = new Map(stored.map((m) => [m.id, m]));
    expect(byId.get(organizer.id)).toMatchObject({
      role: "ORGANIZER",
      teamId: null,
    });
    expect(byId.get(judge.id)).toMatchObject({ role: "JUDGE", teamId: null });
    expect(byId.get(teamMember.id)).toMatchObject({
      role: "TEAM",
      teamId: team.id,
    });
    expect(stored).toHaveLength(3);
  });

  it("gives members unique default user IDs and accepts one", async () => {
    const event = await createEvent(testDb);
    const first = await createMember(testDb, {
      eventId: event.id,
      role: "JUDGE",
    });
    const second = await createMember(testDb, {
      eventId: event.id,
      role: "JUDGE",
    });
    const chosen = await createMember(testDb, {
      eventId: event.id,
      role: "ORGANIZER",
      userId: "user_chosen",
    });

    expect(first.userId).not.toBe(second.userId);
    expect(
      await testDb.eventMember.findUniqueOrThrow({ where: { id: chosen.id } }),
    ).toMatchObject({ userId: "user_chosen", role: "ORGANIZER" });
  });

  it("relies on the database CHECK to reject a TEAM member without a team", async () => {
    const event = await createEvent(testDb);

    await expect(
      testDb.eventMember.create({
        data: { eventId: event.id, userId: "user_no_team", role: "TEAM" },
      }),
    ).rejects.toThrow(/EventMember_teamId_only_for_team/);
    expect(await testDb.eventMember.count()).toBe(0);
  });
});

describe("createAssignment", () => {
  it("persists an unsubmitted assignment by default", async () => {
    const { event, team, judge } = await eventWithJudgeAndTeam();
    const assignment = await createAssignment(testDb, {
      eventId: event.id,
      judgeId: judge.id,
      teamId: team.id,
    });

    expect(
      await testDb.assignment.findUniqueOrThrow({
        where: { id: assignment.id },
      }),
    ).toMatchObject({
      eventId: event.id,
      judgeId: judge.id,
      teamId: team.id,
      comment: null,
      submittedAt: null,
    });
  });

  it("applies overrides", async () => {
    const { event, team, judge } = await eventWithJudgeAndTeam();
    const submittedAt = new Date("2026-12-03T15:00:00.000Z");
    const assignment = await createAssignment(testDb, {
      eventId: event.id,
      judgeId: judge.id,
      teamId: team.id,
      comment: "Clear demo",
      submittedAt,
    });

    expect(
      await testDb.assignment.findUniqueOrThrow({
        where: { id: assignment.id },
      }),
    ).toMatchObject({ comment: "Clear demo", submittedAt });
  });

  it("refuses a member who isn't a judge of the event", async () => {
    const { event, team } = await eventWithJudgeAndTeam();
    const organizer = await createMember(testDb, {
      eventId: event.id,
      role: "ORGANIZER",
    });
    const other = await createEvent(testDb);
    const otherJudge = await createMember(testDb, {
      eventId: other.id,
      role: "JUDGE",
    });

    for (const judgeId of [organizer.id, otherJudge.id]) {
      await expect(
        createAssignment(testDb, {
          eventId: event.id,
          judgeId,
          teamId: team.id,
        }),
      ).rejects.toThrow(/not a JUDGE/);
    }
    expect(await testDb.assignment.count()).toBe(0);
  });
});

describe("createConflict", () => {
  it("persists a judge-declared conflict by default", async () => {
    const { event, team, judge } = await eventWithJudgeAndTeam();
    const conflict = await createConflict(testDb, {
      eventId: event.id,
      judgeId: judge.id,
      teamId: team.id,
    });

    expect(
      await testDb.conflict.findUniqueOrThrow({ where: { id: conflict.id } }),
    ).toMatchObject({
      eventId: event.id,
      judgeId: judge.id,
      teamId: team.id,
      declaredBy: "JUDGE",
    });
  });

  it("applies overrides", async () => {
    const { event, team, judge } = await eventWithJudgeAndTeam();
    const conflict = await createConflict(testDb, {
      eventId: event.id,
      judgeId: judge.id,
      teamId: team.id,
      declaredBy: "ORGANIZER",
    });

    expect(
      await testDb.conflict.findUniqueOrThrow({ where: { id: conflict.id } }),
    ).toMatchObject({ declaredBy: "ORGANIZER" });
  });

  it("refuses a member who isn't a judge of the event", async () => {
    const { event, team } = await eventWithJudgeAndTeam();
    const organizer = await createMember(testDb, {
      eventId: event.id,
      role: "ORGANIZER",
    });

    await expect(
      createConflict(testDb, {
        eventId: event.id,
        judgeId: organizer.id,
        teamId: team.id,
      }),
    ).rejects.toThrow(/not a JUDGE/);
    expect(await testDb.conflict.count()).toBe(0);
  });
});
