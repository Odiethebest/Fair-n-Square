import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EventStatus } from "@/domain/rubric";
import { assignJudges } from "@/server/actions/assignments";
import { getAssignmentsPage } from "@/server/queries/assignments";
import type { AssignJudgesState } from "@/server/validation/assignment-form";
import {
  createAssignment,
  createConflict,
  createEvent,
  createMember,
  createTeam,
} from "../factories";
import { signInAs } from "./clerk-stub";
import { testDb } from "./test-db";

const INITIAL_STATE: AssignJudgesState = { errors: [] };

/** What Next's real notFound() throws. */
const NOT_FOUND = { digest: "NEXT_HTTP_ERROR_FALLBACK;404" };

const T0 = new Date("2026-12-01T00:00:00.000Z").getTime();

/** A fixed time `seconds` after T0, so join and creation order are certain. */
function at(seconds: number): Date {
  return new Date(T0 + seconds * 1000);
}

/**
 * Event A, in `status`, with k = 2: an organizer who is also its first
 * judge, three more judges, teams Rocket, Comet, and Nebula (added in that
 * order), a member of Rocket, and judge 2 conflicted with Rocket. Event B
 * has its own organizer, judge, team, and one assignment.
 */
async function seed(status: EventStatus = "DRAFT") {
  const event = await createEvent(testDb, {
    name: "Event A",
    status,
    judgesPerTeam: 2,
  });
  const eventId = event.id;
  const organizer = await createMember(testDb, {
    eventId,
    role: "ORGANIZER",
    createdAt: at(0),
  });
  const ownJudge = await createMember(testDb, {
    eventId,
    role: "JUDGE",
    userId: organizer.userId,
    createdAt: at(1),
  });
  const judge2 = await createMember(testDb, {
    eventId,
    role: "JUDGE",
    createdAt: at(2),
  });
  const judge3 = await createMember(testDb, {
    eventId,
    role: "JUDGE",
    createdAt: at(3),
  });
  const judge4 = await createMember(testDb, {
    eventId,
    role: "JUDGE",
    createdAt: at(4),
  });
  const rocket = await createTeam(testDb, {
    eventId,
    name: "Rocket",
    createdAt: at(10),
  });
  const comet = await createTeam(testDb, {
    eventId,
    name: "Comet",
    createdAt: at(11),
  });
  const nebula = await createTeam(testDb, {
    eventId,
    name: "Nebula",
    createdAt: at(12),
  });
  const teamMember = await createMember(testDb, {
    eventId,
    role: "TEAM",
    teamId: rocket.id,
    createdAt: at(5),
  });
  await createConflict(testDb, {
    eventId,
    judgeId: judge2.id,
    teamId: rocket.id,
  });

  const otherEvent = await createEvent(testDb, {
    name: "Event B",
    judgesPerTeam: 1,
  });
  const otherOrganizer = await createMember(testDb, {
    eventId: otherEvent.id,
    role: "ORGANIZER",
  });
  const otherJudge = await createMember(testDb, {
    eventId: otherEvent.id,
    role: "JUDGE",
  });
  const otherTeam = await createTeam(testDb, {
    eventId: otherEvent.id,
    name: "Pulsar",
  });
  await createAssignment(testDb, {
    eventId: otherEvent.id,
    judgeId: otherJudge.id,
    teamId: otherTeam.id,
  });

  return {
    event,
    organizer,
    judges: [ownJudge, judge2, judge3, judge4] as const,
    teams: [rocket, comet, nebula] as const,
    teamMember,
    otherEvent,
    otherOrganizer,
    otherJudge,
  };
}

/** The field the Assign judges button submits. */
function form(eventId: string): FormData {
  const data = new FormData();
  data.append("eventId", eventId);
  return data;
}

async function assignmentsOf(eventId: string) {
  return testDb.assignment.findMany({
    where: { eventId },
    orderBy: { id: "asc" },
    select: { id: true, judgeId: true, teamId: true },
  });
}

function judgesOfTeam(
  rows: readonly { judgeId: string; teamId: string }[],
  teamId: string,
): string[] {
  return rows
    .filter((row) => row.teamId === teamId)
    .map((row) => row.judgeId)
    .sort();
}

describe("assignJudges", () => {
  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    // requireEventRole and the lock log refusals; keep the output quiet.
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    warn.mockRestore();
  });

  it.each<EventStatus>(["DRAFT", "JUDGING"])(
    "lets the organizer assign judges in %s: every team gets k distinct judges of the event, never a conflicted one",
    async (status) => {
      const { event, organizer, judges, teams, otherEvent } =
        await seed(status);
      const [rocket] = teams;
      const judge2 = judges[1];
      signInAs(organizer.userId);

      expect(await assignJudges(INITIAL_STATE, form(event.id))).toEqual({
        errors: [],
        added: 6,
      });

      const rows = await assignmentsOf(event.id);
      const judgeIds = judges.map((judge) => judge.id);
      for (const team of teams) {
        const onTeam = judgesOfTeam(rows, team.id);
        expect(onTeam).toHaveLength(2);
        expect(new Set(onTeam).size).toBe(2);
        for (const judgeId of onTeam) {
          expect(judgeIds).toContain(judgeId);
        }
      }
      expect(judgesOfTeam(rows, rocket.id)).not.toContain(judge2.id);
      expect(
        await testDb.assignment.count({ where: { eventId: otherEvent.id } }),
      ).toBe(1);
      expect(warn).not.toHaveBeenCalled();
    },
  );

  it("adds nothing on a re-run when every team has its judges, and keeps every assignment", async () => {
    const { event, organizer } = await seed();
    signInAs(organizer.userId);
    await assignJudges(INITIAL_STATE, form(event.id));
    const before = await assignmentsOf(event.id);

    expect(await assignJudges(INITIAL_STATE, form(event.id))).toEqual({
      errors: [],
      added: 0,
    });
    expect(await assignmentsOf(event.id)).toEqual(before);
  });

  it("gives judges only to a team added since the last run", async () => {
    const { event, organizer } = await seed();
    signInAs(organizer.userId);
    await assignJudges(INITIAL_STATE, form(event.id));
    const before = await assignmentsOf(event.id);
    const quasar = await createTeam(testDb, {
      eventId: event.id,
      name: "Quasar",
    });

    expect(await assignJudges(INITIAL_STATE, form(event.id))).toEqual({
      errors: [],
      added: 2,
    });
    const after = await assignmentsOf(event.id);
    expect(after.filter((row) => row.teamId !== quasar.id)).toEqual(before);
    expect(judgesOfTeam(after, quasar.id)).toHaveLength(2);
  });

  it("fills only the teams of a judge whose membership was deleted, and keeps every other assignment", async () => {
    const { event, organizer, judges, teams } = await seed();
    const judge3 = judges[2];
    signInAs(organizer.userId);
    await assignJudges(INITIAL_STATE, form(event.id));
    const before = await assignmentsOf(event.id);
    const theirTeams = before
      .filter((row) => row.judgeId === judge3.id)
      .map((row) => row.teamId);
    expect(theirTeams.length).toBeGreaterThan(0);

    // Deleting the membership deletes its assignments (a cascade).
    await testDb.eventMember.delete({ where: { id: judge3.id } });

    expect(await assignJudges(INITIAL_STATE, form(event.id))).toEqual({
      errors: [],
      added: theirTeams.length,
    });
    const after = await assignmentsOf(event.id);
    const kept = before.filter((row) => row.judgeId !== judge3.id);
    expect(after.filter((row) => kept.some((k) => k.id === row.id))).toEqual(
      kept,
    );
    for (const team of teams) {
      expect(judgesOfTeam(after, team.id)).toHaveLength(2);
    }
    expect(after.map((row) => row.judgeId)).not.toContain(judge3.id);
  });

  it("names a team that can't get k judges and writes nothing, not even for the teams it could fill", async () => {
    const { event, organizer, judges, teams } = await seed();
    const nebula = teams[2];
    // Only the organizer's own judge row can score Nebula now.
    for (const judge of judges.slice(1)) {
      await createConflict(testDb, {
        eventId: event.id,
        judgeId: judge.id,
        teamId: nebula.id,
        declaredBy: "ORGANIZER",
      });
    }
    signInAs(organizer.userId);

    expect(await assignJudges(INITIAL_STATE, form(event.id))).toEqual({
      errors: [{ code: "not_enough_judges", path: ["teams", nebula.id] }],
    });
    expect(await assignmentsOf(event.id)).toEqual([]);
  });

  it("ignores organizer and team memberships: only JUDGE rows are assigned", async () => {
    const { event, organizer, teamMember, judges } = await seed();
    signInAs(organizer.userId);
    await assignJudges(INITIAL_STATE, form(event.id));

    const rows = await assignmentsOf(event.id);
    expect(rows).toHaveLength(6);
    const assigned = new Set(rows.map((row) => row.judgeId));
    expect(assigned.has(organizer.id)).toBe(false);
    expect(assigned.has(teamMember.id)).toBe(false);
    for (const judgeId of assigned) {
      expect(judges.map((judge) => judge.id)).toContain(judgeId);
    }
  });

  it.each<EventStatus>(["CLOSED", "RELEASED"])(
    "refuses in %s with assignment_locked, writes nothing, and logs the refusal",
    async (status) => {
      const { event, organizer } = await seed(status);
      signInAs(organizer.userId);

      expect(await assignJudges(INITIAL_STATE, form(event.id))).toEqual({
        errors: [{ code: "assignment_locked", path: [] }],
      });
      expect(await assignmentsOf(event.id)).toEqual([]);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(JSON.parse(String(warn.mock.calls[0]?.[0]))).toEqual({
        msg: "assignment_locked",
        eventId: event.id,
        status,
      });
    },
  );

  describe("rejects everyone but the event's organizers", () => {
    /**
     * Signed in as `userId`, the call is a 404 from the role check, logged
     * once, and no assignment is written.
     */
    async function expectRejected(userId: string, eventId: string) {
      signInAs(userId);
      await expect(
        assignJudges(INITIAL_STATE, form(eventId)),
      ).rejects.toMatchObject(NOT_FOUND);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(JSON.parse(String(warn.mock.calls[0]?.[0]))).toMatchObject({
        msg: "authz_denied",
        reason: "missing_role",
        eventId,
      });
      expect(await assignmentsOf(eventId)).toEqual([]);
    }

    it("rejects a judge of the event", async () => {
      const { event, judges } = await seed();
      await expectRejected(judges[1].userId, event.id);
    });

    it("rejects a team member of the event", async () => {
      const { event, teamMember } = await seed();
      await expectRejected(teamMember.userId, event.id);
    });

    it("rejects a signed-in user who isn't a member", async () => {
      const { event } = await seed();
      await expectRejected("user_not_a_member", event.id);
    });

    it("rejects an organizer of another event", async () => {
      const { event, otherOrganizer } = await seed();
      await expectRejected(otherOrganizer.userId, event.id);
    });

    it("rejects a malformed event ID with the same 404", async () => {
      const { organizer } = await seed();
      signInAs(organizer.userId);
      await expect(
        assignJudges(INITIAL_STATE, form("not-a-cuid")),
      ).rejects.toMatchObject(NOT_FOUND);
      expect(await testDb.assignment.count()).toBe(1);
    });

    it("rejects a signed-out caller", async () => {
      const { event } = await seed();
      await expect(assignJudges(INITIAL_STATE, form(event.id))).rejects.toThrow(
        "test stub: signed out",
      );
      expect(await assignmentsOf(event.id)).toEqual([]);
    });
  });
});

describe("getAssignmentsPage", () => {
  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    warn.mockRestore();
  });

  it("shows the organizer each team's judges, numbered in the order they joined, with their own judge row marked and nothing from another event", async () => {
    const { event, organizer, judges, teams } = await seed();
    const [ownJudge, , judge3, judge4] = judges;
    const [rocket, comet, nebula] = teams;
    await createAssignment(testDb, {
      eventId: event.id,
      judgeId: judge3.id,
      teamId: rocket.id,
      submittedAt: at(100),
    });
    await createAssignment(testDb, {
      eventId: event.id,
      judgeId: ownJudge.id,
      teamId: rocket.id,
    });
    await createAssignment(testDb, {
      eventId: event.id,
      judgeId: judge4.id,
      teamId: comet.id,
    });
    signInAs(organizer.userId);

    const page = await getAssignmentsPage(event.id);

    expect(page).toEqual({
      id: event.id,
      name: "Event A",
      status: "DRAFT",
      judgesPerTeam: 2,
      canAssign: true,
      judges: [
        { number: 1, isYou: true, load: 1 },
        { number: 2, isYou: false, load: 0 },
        { number: 3, isYou: false, load: 1 },
        { number: 4, isYou: false, load: 1 },
      ],
      teams: [
        {
          id: rocket.id,
          name: "Rocket",
          judges: [
            { number: 1, isYou: true, submitted: false },
            { number: 3, isYou: false, submitted: true },
          ],
        },
        {
          id: comet.id,
          name: "Comet",
          judges: [{ number: 4, isYou: false, submitted: false }],
        },
        { id: nebula.id, name: "Nebula", judges: [] },
      ],
    });
    // Judges are shown by number only: no Clerk user ID reaches the page.
    for (const judge of judges) {
      expect(JSON.stringify(page)).not.toContain(judge.userId);
    }
  });

  it.each<[EventStatus, boolean]>([
    ["DRAFT", true],
    ["JUDGING", true],
    ["CLOSED", false],
    ["RELEASED", false],
  ])("in %s, says whether judges can be assigned (%s)", async (status, can) => {
    const { event, organizer } = await seed(status);
    signInAs(organizer.userId);

    const page = await getAssignmentsPage(event.id);

    expect(page.status).toBe(status);
    expect(page.canAssign).toBe(can);
  });

  describe("rejects everyone but the event's organizers", () => {
    async function expectRejected(userId: string, eventId: string) {
      signInAs(userId);
      await expect(getAssignmentsPage(eventId)).rejects.toMatchObject(
        NOT_FOUND,
      );
      expect(warn).toHaveBeenCalledTimes(1);
      expect(JSON.parse(String(warn.mock.calls[0]?.[0]))).toMatchObject({
        msg: "authz_denied",
        reason: "missing_role",
        eventId,
      });
    }

    it("rejects a judge of the event", async () => {
      const { event, judges } = await seed();
      await expectRejected(judges[1].userId, event.id);
    });

    it("rejects a team member of the event", async () => {
      const { event, teamMember } = await seed();
      await expectRejected(teamMember.userId, event.id);
    });

    it("rejects a signed-in user who isn't a member", async () => {
      const { event } = await seed();
      await expectRejected("user_not_a_member", event.id);
    });

    it("rejects an organizer of another event", async () => {
      const { event, otherOrganizer } = await seed();
      await expectRejected(otherOrganizer.userId, event.id);
    });

    it("rejects a signed-out caller", async () => {
      const { event } = await seed();
      await expect(getAssignmentsPage(event.id)).rejects.toThrow(
        "test stub: signed out",
      );
    });
  });
});
