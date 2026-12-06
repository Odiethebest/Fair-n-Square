import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EventStatus } from "@/domain/rubric";
import { getResultsPage } from "@/server/queries/results";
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

/**
 * Event A (Impact 60, Execution 40) in `status`:
 * - judge 1: Alpha 8/6 (7.2), Bravo 4/4 (4.0) → z 1, -1
 * - judge 2: Alpha 5/5 (5.0), Bravo 7/9 (7.8) → z -1, 1; Charlie pending
 *   So Alpha and Bravo both score 0; Alpha's mean weighted score (6.1)
 *   beats Bravo's (5.9). Charlie is unranked (0 of 1), and Delta has no
 *   assignments (0 of 0).
 * - an organizer, and a member of Alpha
 * Event B, with its own organizer, judge, team, and a submitted score.
 */
async function seed(status: EventStatus = "CLOSED") {
  const event = await createEvent(testDb, { name: "Event A", status });
  const [impact, execution] = event.criteria;
  if (!impact || !execution) {
    throw new Error("seed: the factory's default criteria changed");
  }
  const organizer = await createMember(testDb, {
    eventId: event.id,
    role: "ORGANIZER",
  });
  const judge1 = await createMember(testDb, {
    eventId: event.id,
    role: "JUDGE",
  });
  const judge2 = await createMember(testDb, {
    eventId: event.id,
    role: "JUDGE",
  });
  const alpha = await createTeam(testDb, { eventId: event.id, name: "Alpha" });
  const bravo = await createTeam(testDb, { eventId: event.id, name: "Bravo" });
  const charlie = await createTeam(testDb, {
    eventId: event.id,
    name: "Charlie",
  });
  const delta = await createTeam(testDb, { eventId: event.id, name: "Delta" });
  const teamMember = await createMember(testDb, {
    eventId: event.id,
    role: "TEAM",
    teamId: alpha.id,
  });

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
      submittedAt:
        values === null ? undefined : new Date("2026-12-01T10:00:00Z"),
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
  const criteria = [impact, execution];
  await score(event.id, criteria, judge1.id, alpha.id, [8, 6]);
  await score(event.id, criteria, judge1.id, bravo.id, [4, 4]);
  await score(event.id, criteria, judge2.id, alpha.id, [5, 5]);
  await score(event.id, criteria, judge2.id, bravo.id, [7, 9]);
  await score(event.id, criteria, judge2.id, charlie.id, null);

  const otherEvent = await createEvent(testDb, { name: "Event B", status });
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
    judges: [judge1, judge2],
    teams: { alpha, bravo, charlie, delta },
    teamMember,
    otherOrganizer,
  };
}

describe("getResultsPage", () => {
  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    // requireEventRole logs each denial; keep the test output quiet.
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    warn.mockRestore();
  });

  it("shows the organizer every team with its rank, normalized score, mean weighted score, and submissions, and nothing from another event", async () => {
    const { event, organizer, judges, teams } = await seed("CLOSED");
    signInAs(organizer.userId);

    const page = await getResultsPage(event.id);

    expect(page).toEqual({
      id: event.id,
      name: "Event A",
      status: "CLOSED",
      scaleMin: 1,
      scaleMax: 10,
      canRelease: true,
      rows: [
        {
          teamId: teams.alpha.id,
          name: "Alpha",
          rank: 1,
          score: expect.closeTo(0, 9),
          meanWeightedScore: expect.closeTo(6.1, 9),
          submitted: 2,
          assigned: 2,
        },
        {
          teamId: teams.bravo.id,
          name: "Bravo",
          rank: 2,
          score: expect.closeTo(0, 9),
          meanWeightedScore: expect.closeTo(5.9, 9),
          submitted: 2,
          assigned: 2,
        },
        {
          teamId: teams.charlie.id,
          name: "Charlie",
          rank: null,
          score: null,
          meanWeightedScore: null,
          submitted: 0,
          assigned: 1,
        },
        {
          teamId: teams.delta.id,
          name: "Delta",
          rank: null,
          score: null,
          meanWeightedScore: null,
          submitted: 0,
          assigned: 0,
        },
      ],
    });
    // Judges never appear: not their membership IDs, not their Clerk IDs.
    const json = JSON.stringify(page);
    for (const judge of judges) {
      expect(json).not.toContain(judge.id);
      expect(json).not.toContain(judge.userId);
    }
    expect(warn).not.toHaveBeenCalled();
  });

  it.each<[EventStatus, boolean]>([
    ["DRAFT", false],
    ["JUDGING", false],
    ["CLOSED", true],
    ["RELEASED", false],
  ])(
    "shows the organizer the ranking in %s, and canRelease is %s",
    async (status, canRelease) => {
      const { event, organizer } = await seed(status);
      signInAs(organizer.userId);

      const page = await getResultsPage(event.id);

      expect(page.status).toBe(status);
      expect(page.canRelease).toBe(canRelease);
      expect(page.rows.map((row) => [row.name, row.rank])).toEqual([
        ["Alpha", 1],
        ["Bravo", 2],
        ["Charlie", null],
        ["Delta", null],
      ]);
    },
  );

  describe("rejects everyone but the event's organizers", () => {
    /** Signed in as `userId`, the read is a 404 from the role check, logged once. */
    async function expectRejected(userId: string, eventId: string) {
      signInAs(userId);
      await expect(getResultsPage(eventId)).rejects.toMatchObject(NOT_FOUND);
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

    it("rejects a team member of the event before release", async () => {
      const { event, teamMember } = await seed("CLOSED");
      await expectRejected(teamMember.userId, event.id);
    });

    it("rejects a team member of the event after release too: teams see results on their own page", async () => {
      const { event, teamMember } = await seed("RELEASED");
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
      await expect(getResultsPage("not-a-cuid")).rejects.toMatchObject(
        NOT_FOUND,
      );
    });

    it("rejects a signed-out caller", async () => {
      const { event } = await seed();
      await expect(getResultsPage(event.id)).rejects.toThrow(
        "test stub: signed out",
      );
    });
  });
});
