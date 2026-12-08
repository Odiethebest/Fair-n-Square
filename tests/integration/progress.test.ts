import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/events/[eventId]/progress/route";
import { getAssignmentsPage } from "@/server/queries/assignments";
import {
  createAssignment,
  createEvent,
  createMember,
  createTeam,
} from "../factories";
import { signInAs } from "./clerk-stub";
import { testDb } from "./test-db";

/** What Next's real notFound() throws. */
const NOT_FOUND = { digest: "NEXT_HTTP_ERROR_FALLBACK;404" };

function at(minute: number): Date {
  return new Date(Date.UTC(2026, 11, 1, 10, minute));
}

/** Calls the route the way Next does, for `eventId`. */
function getProgress(eventId: string): Promise<Response> {
  return GET(new Request(`http://localhost/api/events/${eventId}/progress`), {
    params: Promise.resolve({ eventId }),
  });
}

async function score(
  eventId: string,
  criteria: readonly { id: string }[],
  judgeId: string,
  teamId: string,
  values: readonly number[] | null,
) {
  const assignment = await createAssignment(testDb, {
    eventId,
    judgeId,
    teamId,
    submittedAt: values === null ? undefined : at(30),
  });
  for (const [i, value] of (values ?? []).entries()) {
    const criterion = criteria[i];
    if (!criterion) {
      throw new Error("seed: more values than criteria");
    }
    await testDb.score.create({
      data: { assignmentId: assignment.id, criterionId: criterion.id, value },
    });
  }
}

/**
 * Event A (JUDGING, scale 1–10, Impact 60 / Execution 40, k = 3).
 * Judges are created out of order, so only `createdAt` makes judge1 Judge 1:
 * - Alpha: Judge 1 gives 9, Judges 2 and 3 give 5 → Judge 1 is an outlier
 * - Bravo: Judge 2 gives 5; Judge 1 pending
 * - Charlie: Judge 2 gives 5; Judge 3 pending
 * - Delta: no assignments
 * Judge 2 has three submissions, all 5 → flat.
 * Plus an organizer and a member of Alpha.
 * Event B, with its own organizer, judge, team "Echo", and a submitted score.
 */
async function seed() {
  const event = await createEvent(testDb, {
    name: "Event A",
    status: "JUDGING",
  });
  const organizer = await createMember(testDb, {
    eventId: event.id,
    role: "ORGANIZER",
    createdAt: at(0),
  });
  const judge3 = await createMember(testDb, {
    eventId: event.id,
    role: "JUDGE",
    createdAt: at(3),
  });
  const judge1 = await createMember(testDb, {
    eventId: event.id,
    role: "JUDGE",
    createdAt: at(1),
  });
  const judge2 = await createMember(testDb, {
    eventId: event.id,
    role: "JUDGE",
    createdAt: at(2),
  });
  const alpha = await createTeam(testDb, {
    eventId: event.id,
    name: "Alpha",
    createdAt: at(10),
  });
  const bravo = await createTeam(testDb, {
    eventId: event.id,
    name: "Bravo",
    createdAt: at(11),
  });
  const charlie = await createTeam(testDb, {
    eventId: event.id,
    name: "Charlie",
    createdAt: at(12),
  });
  const delta = await createTeam(testDb, {
    eventId: event.id,
    name: "Delta",
    createdAt: at(13),
  });
  const teamMember = await createMember(testDb, {
    eventId: event.id,
    role: "TEAM",
    teamId: alpha.id,
  });

  const c = event.criteria;
  await score(event.id, c, judge1.id, alpha.id, [9, 9]);
  await score(event.id, c, judge2.id, alpha.id, [5, 5]);
  await score(event.id, c, judge3.id, alpha.id, [5, 5]);
  await score(event.id, c, judge2.id, bravo.id, [5, 5]);
  await score(event.id, c, judge1.id, bravo.id, null);
  await score(event.id, c, judge2.id, charlie.id, [5, 5]);
  await score(event.id, c, judge3.id, charlie.id, null);

  const otherEvent = await createEvent(testDb, {
    name: "Event B",
    status: "JUDGING",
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
    name: "Echo",
  });
  await score(
    otherEvent.id,
    otherEvent.criteria,
    otherJudge.id,
    otherTeam.id,
    [9, 9],
  );

  return {
    event,
    organizer,
    judges: [judge1, judge2, judge3],
    teams: { alpha, bravo, charlie, delta },
    teamMember,
    otherOrganizer,
    otherJudge,
  };
}

describe("GET /api/events/[eventId]/progress", () => {
  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    // requireEventRole logs each denial; keep the test output quiet.
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    warn.mockRestore();
  });

  it("gives the organizer every team and judge with submissions and #44's flags, uncached, by judge number only, and nothing from another event", async () => {
    const { event, organizer, judges, teams, otherJudge } = await seed();
    signInAs(organizer.userId);

    const response = await getProgress(event.id);

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const body: unknown = await response.json();
    expect(body).toEqual({
      id: event.id,
      name: "Event A",
      status: "JUDGING",
      judgesPerTeam: 3,
      teams: [
        {
          teamId: teams.alpha.id,
          name: "Alpha",
          submitted: 3,
          assigned: 3,
          missingJudges: [],
          outliers: [{ judge: 1, weightedScore: 9, othersMean: 5 }],
        },
        {
          teamId: teams.bravo.id,
          name: "Bravo",
          submitted: 1,
          assigned: 2,
          missingJudges: [1],
          outliers: [],
        },
        {
          teamId: teams.charlie.id,
          name: "Charlie",
          submitted: 1,
          assigned: 2,
          missingJudges: [3],
          outliers: [],
        },
        {
          teamId: teams.delta.id,
          name: "Delta",
          submitted: 0,
          assigned: 0,
          missingJudges: [],
          outliers: [],
        },
      ],
      judges: [
        { number: 1, submitted: 1, assigned: 2, flat: null },
        { number: 2, submitted: 3, assigned: 3, flat: { weightedScore: 5 } },
        { number: 3, submitted: 1, assigned: 2, flat: null },
      ],
    });
    // Judges appear only by number: no membership IDs, no Clerk IDs.
    const json = JSON.stringify(body);
    for (const judge of [...judges, otherJudge]) {
      expect(json).not.toContain(judge.id);
      expect(json).not.toContain(judge.userId);
    }
    expect(json).not.toContain("Echo");
    expect(warn).not.toHaveBeenCalled();
  });

  it("numbers judges the same way as the assignments page", async () => {
    const { event, organizer } = await seed();
    signInAs(organizer.userId);

    const progress = (await (await getProgress(event.id)).json()) as {
      judges: { number: number; assigned: number }[];
      teams: { name: string; missingJudges: number[] }[];
    };
    const assignments = await getAssignmentsPage(event.id);

    expect(progress.judges.map((j) => [j.number, j.assigned])).toEqual(
      assignments.judges.map((j) => [j.number, j.load]),
    );
    for (const team of assignments.teams) {
      const pending = team.judges
        .filter((j) => !j.submitted)
        .map((j) => j.number);
      expect(
        progress.teams.find((t) => t.name === team.name)?.missingJudges,
      ).toEqual(pending);
    }
  });

  it("shows every team and judge at 0 of 0 with no flags when the event has no assignments", async () => {
    const event = await createEvent(testDb, { name: "Empty", status: "DRAFT" });
    const organizer = await createMember(testDb, {
      eventId: event.id,
      role: "ORGANIZER",
    });
    await createMember(testDb, { eventId: event.id, role: "JUDGE" });
    const team = await createTeam(testDb, { eventId: event.id, name: "Solo" });
    signInAs(organizer.userId);

    const response = await getProgress(event.id);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      id: event.id,
      name: "Empty",
      status: "DRAFT",
      judgesPerTeam: 3,
      teams: [
        {
          teamId: team.id,
          name: "Solo",
          submitted: 0,
          assigned: 0,
          missingJudges: [],
          outliers: [],
        },
      ],
      judges: [{ number: 1, submitted: 0, assigned: 0, flat: null }],
    });
  });

  describe("rejects everyone but the event's organizers, as requireEventRole does", () => {
    /** Signed in as `userId`, the request is a 404 from the role check, logged once. */
    async function expectRejected(userId: string, eventId: string) {
      signInAs(userId);
      await expect(getProgress(eventId)).rejects.toMatchObject(NOT_FOUND);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(JSON.parse(String(warn.mock.calls[0]?.[0]))).toMatchObject({
        msg: "authz_denied",
        reason: "missing_role",
        eventId,
      });
    }

    it("rejects a judge of the event", async () => {
      const { event, judges } = await seed();
      await expectRejected(judges[0].userId, event.id);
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
      await expect(getProgress("not-a-cuid")).rejects.toMatchObject(NOT_FOUND);
      expect(JSON.parse(String(warn.mock.calls[0]?.[0]))).toMatchObject({
        msg: "authz_denied",
        reason: "invalid_event_id",
      });
    });

    it("rejects a signed-out request before reading anything", async () => {
      const { event } = await seed();
      await expect(getProgress(event.id)).rejects.toThrow(
        "test stub: signed out",
      );
    });
  });
});
