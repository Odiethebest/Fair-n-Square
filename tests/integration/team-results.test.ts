import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EventStatus } from "@/domain/rubric";
import { getTeamPage } from "@/server/queries/team-results";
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
 * - Alpha (table A1, a description, an https demo URL), Bravo (a
 *   javascript: demo URL), and Charlie (nothing submitted)
 * - judge1: Alpha 8/6 "Great pitch", Bravo 4/4 "Needs work"
 * - judge2: Alpha 5/5 (no comment), Bravo 7/9 (blank comment), and Charlie
 *   not submitted, with a draft comment
 *   So both teams have mean z 0; Alpha's mean weighted score (6.1) beats
 *   Bravo's (5.9): Alpha 1, Bravo 2, Charlie unranked.
 * - a member of Alpha, a member of Bravo, and an organizer
 * Event B (RELEASED), with its own organizer, judge, team, and team member.
 */
async function seed(status: EventStatus = "RELEASED") {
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
  const alpha = await createTeam(testDb, {
    eventId: event.id,
    name: "Alpha",
    tableNumber: "A1",
    description: "Alpha's project",
    demoUrl: "https://alpha.example/demo",
  });
  const bravo = await createTeam(testDb, {
    eventId: event.id,
    name: "Bravo",
    demoUrl: "javascript:alert(1)",
  });
  const charlie = await createTeam(testDb, {
    eventId: event.id,
    name: "Charlie",
  });
  const alphaMember = await createMember(testDb, {
    eventId: event.id,
    role: "TEAM",
    teamId: alpha.id,
  });
  const bravoMember = await createMember(testDb, {
    eventId: event.id,
    role: "TEAM",
    teamId: bravo.id,
  });

  const submittedAt = new Date("2026-01-15T09:00:00Z");
  async function score(
    judgeId: string,
    teamId: string,
    values: [number, number] | null,
    comment?: string,
  ) {
    const assignment = await createAssignment(testDb, {
      eventId: event.id,
      judgeId,
      teamId,
      comment,
      submittedAt: values ? submittedAt : undefined,
    });
    if (values && impact && execution) {
      await testDb.score.createMany({
        data: [
          {
            assignmentId: assignment.id,
            criterionId: impact.id,
            value: values[0],
          },
          {
            assignmentId: assignment.id,
            criterionId: execution.id,
            value: values[1],
          },
        ],
      });
    }
  }
  await score(judge1.id, alpha.id, [8, 6], "Great pitch");
  await score(judge1.id, bravo.id, [4, 4], "Needs work");
  await score(judge2.id, alpha.id, [5, 5]);
  await score(judge2.id, bravo.id, [7, 9], "   ");
  await score(judge2.id, charlie.id, null, "Draft, not sent");

  const otherEvent = await createEvent(testDb, {
    name: "Event B",
    status: "RELEASED",
  });
  const otherOrganizer = await createMember(testDb, {
    eventId: otherEvent.id,
    role: "ORGANIZER",
  });
  const otherTeam = await createTeam(testDb, {
    eventId: otherEvent.id,
    name: "Echo",
  });
  const otherTeamMember = await createMember(testDb, {
    eventId: otherEvent.id,
    role: "TEAM",
    teamId: otherTeam.id,
  });

  return {
    event,
    impact,
    execution,
    organizer,
    judge1,
    judge2,
    alpha,
    bravo,
    charlie,
    alphaMember,
    bravoMember,
    otherEvent,
    otherOrganizer,
    otherTeamMember,
  };
}

type Seeded = Awaited<ReturnType<typeof seed>>;

let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  // requireEventRole logs denials to console.warn; keep the output quiet.
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  warn.mockRestore();
});

function expectOneDenial(eventId: string) {
  const denials = warn.mock.calls
    .map((call: unknown[]): unknown => JSON.parse(String(call[0])))
    .filter(
      (entry: unknown) =>
        typeof entry === "object" &&
        entry !== null &&
        "msg" in entry &&
        entry.msg === "authz_denied",
    );
  expect(denials).toEqual([
    expect.objectContaining({ reason: "missing_role", eventId }),
  ]);
}

describe("getTeamPage before release", () => {
  it.each<EventStatus>(["DRAFT", "JUDGING", "CLOSED"])(
    "shows a team member only their own team's details while the event is %s",
    async (status) => {
      const s = await seed(status);
      signInAs(s.alphaMember.userId);

      expect(await getTeamPage(s.event.id)).toEqual({
        eventId: s.event.id,
        eventName: "Event A",
        status,
        team: {
          id: s.alpha.id,
          name: "Alpha",
          description: "Alpha's project",
          tableNumber: "A1",
          demoUrl: "https://alpha.example/demo",
        },
        results: null,
      });
    },
  );
});

describe("getTeamPage after release", () => {
  it("adds the ranking, the team's per-criterion averages, and its comments", async () => {
    const s = await seed();
    signInAs(s.alphaMember.userId);

    const page = await getTeamPage(s.event.id);

    expect(page.team.id).toBe(s.alpha.id);
    expect(page.results?.ranking).toEqual([
      { teamId: s.alpha.id, name: "Alpha", rank: 1, isOwnTeam: true },
      { teamId: s.bravo.id, name: "Bravo", rank: 2, isOwnTeam: false },
      { teamId: s.charlie.id, name: "Charlie", rank: null, isOwnTeam: false },
    ]);
    expect(
      page.results?.averages.map((a) => [a.name, a.weight, a.average]),
    ).toEqual([
      ["Impact", 60, 6.5],
      ["Execution", 40, 5.5],
    ]);
    expect(page.results?.comments).toEqual(["Great pitch"]);
  });

  it("shows another team's member their own team, averages, and comments, and drops an unsafe demo URL", async () => {
    const s = await seed();
    signInAs(s.bravoMember.userId);

    const page = await getTeamPage(s.event.id);

    expect(page.team).toEqual({
      id: s.bravo.id,
      name: "Bravo",
      description: null,
      tableNumber: null,
      demoUrl: null,
    });
    expect(page.results?.ranking.find((e) => e.isOwnTeam)?.name).toBe("Bravo");
    expect(page.results?.averages.map((a) => [a.name, a.average])).toEqual([
      ["Impact", 5.5],
      ["Execution", 6.5],
    ]);
    expect(page.results?.comments).toEqual(["Needs work"]);
  });

  it("never includes a judge's member ID or user ID, or another team's comments", async () => {
    const s = await seed();
    signInAs(s.alphaMember.userId);

    const text = JSON.stringify(await getTeamPage(s.event.id));

    for (const judge of [s.judge1, s.judge2]) {
      expect(text).not.toContain(judge.id);
      expect(text).not.toContain(judge.userId);
    }
    expect(text).not.toContain("Needs work");
    expect(text).not.toContain("Draft, not sent");
    expect(text).toContain("Great pitch");
  });
});

describe("getTeamPage authorization", () => {
  const REJECTED: [string, (s: Seeded) => string][] = [
    ["a judge of the event", (s) => s.judge1.userId],
    [
      "an organizer of the event who isn't on a team",
      (s) => s.organizer.userId,
    ],
    ["a signed-in user who isn't a member", () => "user_not_a_member"],
    ["a team member of another event", (s) => s.otherTeamMember.userId],
    ["an organizer of another event", (s) => s.otherOrganizer.userId],
  ];

  it.each(REJECTED)("rejects %s with the 404", async (_label, who) => {
    const s = await seed();
    signInAs(who(s));

    await expect(getTeamPage(s.event.id)).rejects.toMatchObject(NOT_FOUND);
    expectOneDenial(s.event.id);
  });

  it("rejects a malformed event ID with the same 404", async () => {
    const s = await seed();
    signInAs(s.alphaMember.userId);

    await expect(getTeamPage("not-a-cuid")).rejects.toMatchObject(NOT_FOUND);
  });

  it("rejects a signed-out caller", async () => {
    const s = await seed();

    await expect(getTeamPage(s.event.id)).rejects.toThrow(
      "test stub: signed out",
    );
  });
});
