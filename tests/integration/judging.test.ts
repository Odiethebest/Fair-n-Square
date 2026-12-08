import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_COMMENT_LENGTH } from "@/domain/judging";
import type { EventStatus } from "@/domain/rubric";
import { submitScores } from "@/server/actions/judging";
import { getJudgeAssignments, getScoringForm } from "@/server/queries/judging";
import type { SubmitScoresState } from "@/server/validation/score-form";
import {
  createAssignment,
  createEvent,
  createMember,
  createTeam,
} from "../factories";
import { signInAs } from "./clerk-stub";
import { testDb } from "./test-db";

const INITIAL_STATE: SubmitScoresState = { errors: [] };

/** What Next's real notFound() throws. */
const NOT_FOUND = { digest: "NEXT_HTTP_ERROR_FALLBACK;404" };

/** A cuid no row has. */
const MISSING_ID = "ckmissing000000000000000";

/**
 * Event A (scale 1–10, criteria Impact 60 and Execution 40) in `status`:
 * - judge: assigned Alpha (not submitted) and Bravo (submitted on 2026-01-15, in the past, with
 *   Impact 4, Execution 6 and a comment)
 * - otherJudge: assigned Alpha and Charlie; their Alpha scores are 9 and 9
 * - Delta has no assignment
 * - an organizer and a member of team Alpha
 * Event B, with its own organizer, a judge, a team, and an assignment.
 */
async function seed(status: EventStatus = "JUDGING") {
  const event = await createEvent(testDb, { name: "Event A", status });
  const [impact, execution] = event.criteria;
  if (!impact || !execution) {
    throw new Error("seed: the factory's default criteria changed");
  }
  const organizer = await createMember(testDb, {
    eventId: event.id,
    role: "ORGANIZER",
  });
  const judge = await createMember(testDb, {
    eventId: event.id,
    role: "JUDGE",
  });
  const otherJudge = await createMember(testDb, {
    eventId: event.id,
    role: "JUDGE",
  });
  const alpha = await createTeam(testDb, {
    eventId: event.id,
    name: "Alpha",
    tableNumber: "A1",
    description: "Alpha's project",
  });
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

  const judgeAlpha = await createAssignment(testDb, {
    eventId: event.id,
    judgeId: judge.id,
    teamId: alpha.id,
  });
  const judgeBravo = await createAssignment(testDb, {
    eventId: event.id,
    judgeId: judge.id,
    teamId: bravo.id,
    comment: "Solid",
    submittedAt: new Date("2026-01-15T09:00:00Z"),
  });
  await testDb.score.createMany({
    data: [
      { assignmentId: judgeBravo.id, criterionId: impact.id, value: 4 },
      { assignmentId: judgeBravo.id, criterionId: execution.id, value: 6 },
    ],
  });
  const otherAlpha = await createAssignment(testDb, {
    eventId: event.id,
    judgeId: otherJudge.id,
    teamId: alpha.id,
    comment: "Other judge's note",
    submittedAt: new Date("2026-01-15T09:30:00Z"),
  });
  await testDb.score.createMany({
    data: [
      { assignmentId: otherAlpha.id, criterionId: impact.id, value: 9 },
      { assignmentId: otherAlpha.id, criterionId: execution.id, value: 9 },
    ],
  });
  await createAssignment(testDb, {
    eventId: event.id,
    judgeId: otherJudge.id,
    teamId: charlie.id,
  });

  const otherEvent = await createEvent(testDb, {
    name: "Event B",
    status: "JUDGING",
  });
  const otherOrganizer = await createMember(testDb, {
    eventId: otherEvent.id,
    role: "ORGANIZER",
  });
  const otherEventJudge = await createMember(testDb, {
    eventId: otherEvent.id,
    role: "JUDGE",
  });
  const otherEventTeam = await createTeam(testDb, {
    eventId: otherEvent.id,
    name: "Echo",
  });
  await createAssignment(testDb, {
    eventId: otherEvent.id,
    judgeId: otherEventJudge.id,
    teamId: otherEventTeam.id,
  });

  return {
    event,
    impact,
    execution,
    organizer,
    judge,
    otherJudge,
    teamMember,
    alpha,
    bravo,
    charlie,
    delta,
    judgeAlpha,
    judgeBravo,
    otherEvent,
    otherEventCriteria: otherEvent.criteria,
    otherOrganizer,
    otherEventJudge,
    otherEventTeam,
  };
}

type Seeded = Awaited<ReturnType<typeof seed>>;

/** The scoring form's fields. */
function scoreForm(
  eventId: string,
  teamId: string,
  scores: Record<string, string>,
  comment?: string,
): FormData {
  const data = new FormData();
  data.append("eventId", eventId);
  data.append("teamId", teamId);
  for (const [criterionId, value] of Object.entries(scores)) {
    data.append(`score.${criterionId}`, value);
  }
  if (comment !== undefined) {
    data.append("comment", comment);
  }
  return data;
}

/** Every assignment and score in the database, to show nothing changed. */
async function snapshot() {
  return {
    assignments: await testDb.assignment.findMany({
      orderBy: { id: "asc" },
      select: { id: true, comment: true, submittedAt: true, updatedAt: true },
    }),
    scores: await testDb.score.findMany({
      orderBy: { id: "asc" },
      select: { id: true, assignmentId: true, criterionId: true, value: true },
    }),
  };
}

async function scoresOf(assignmentId: string) {
  const rows = await testDb.score.findMany({
    where: { assignmentId },
    select: { criterionId: true, value: true },
  });
  return Object.fromEntries(rows.map((r) => [r.criterionId, r.value]));
}

let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  // requireEventRole and the lock log to console.warn; keep the output quiet.
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  warn.mockRestore();
});

/**
 * The rejected roles for every judge entry point: each gets the 404 from
 * requireEventRole, with one authz_denied log.
 */
const REJECTED: [string, (s: Seeded) => string][] = [
  ["a team member of the event", (s) => s.teamMember.userId],
  ["an organizer of the event who isn't a judge", (s) => s.organizer.userId],
  ["a signed-in user who isn't a member", () => "user_not_a_member"],
  ["a judge of another event", (s) => s.otherEventJudge.userId],
  ["an organizer of another event", (s) => s.otherOrganizer.userId],
];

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

/**
 * Exactly one authz_denied log for a team that isn't assigned to the judge.
 * The entry is matched whole and has requireEventRole's shape (msg, reason,
 * eventId, and the roles the action requires), so it carries no user ID and
 * no client-supplied team ID.
 */
function expectNotAssignedDenial(eventId: string) {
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
    {
      msg: "authz_denied",
      reason: "team_not_assigned",
      eventId,
      required: ["JUDGE"],
    },
  ]);
}

describe("getJudgeAssignments", () => {
  it("lists only the judge's assigned teams, by name, each marked submitted or not", async () => {
    const s = await seed();
    signInAs(s.judge.userId);

    expect(await getJudgeAssignments(s.event.id)).toEqual({
      eventId: s.event.id,
      eventName: "Event A",
      status: "JUDGING",
      canEdit: true,
      teams: [
        {
          teamId: s.alpha.id,
          name: "Alpha",
          tableNumber: "A1",
          submitted: false,
        },
        {
          teamId: s.bravo.id,
          name: "Bravo",
          tableNumber: null,
          submitted: true,
        },
      ],
    });
  });

  it.each<EventStatus>(["DRAFT", "CLOSED", "RELEASED"])(
    "still lists the teams while the event is %s, but says editing is locked",
    async (status) => {
      const s = await seed(status);
      signInAs(s.judge.userId);

      const result = await getJudgeAssignments(s.event.id);

      expect(result.canEdit).toBe(false);
      expect(result.teams.map((t) => t.name)).toEqual(["Alpha", "Bravo"]);
    },
  );

  it.each(REJECTED)("rejects %s", async (_label, who) => {
    const s = await seed();
    signInAs(who(s));

    await expect(getJudgeAssignments(s.event.id)).rejects.toMatchObject(
      NOT_FOUND,
    );
    expectOneDenial(s.event.id);
  });

  it("rejects a signed-out caller", async () => {
    const s = await seed();

    await expect(getJudgeAssignments(s.event.id)).rejects.toThrow(
      "test stub: signed out",
    );
  });
});

describe("getScoringForm", () => {
  it("returns the team, the rubric in order, the scale, and the judge's own saved submission", async () => {
    const s = await seed();
    signInAs(s.judge.userId);

    expect(await getScoringForm(s.event.id, s.bravo.id)).toEqual({
      eventId: s.event.id,
      eventName: "Event A",
      status: "JUDGING",
      canEdit: true,
      scaleMin: 1,
      scaleMax: 10,
      team: {
        id: s.bravo.id,
        name: "Bravo",
        tableNumber: null,
        description: null,
      },
      criteria: [
        { id: s.impact.id, name: "Impact", weight: 60 },
        { id: s.execution.id, name: "Execution", weight: 40 },
      ],
      scores: { [s.impact.id]: 4, [s.execution.id]: 6 },
      comment: "Solid",
      submittedAt: new Date("2026-01-15T09:00:00Z"),
    });
  });

  it("never shows another judge's scores or comment for the same team", async () => {
    const s = await seed();
    signInAs(s.judge.userId);

    const result = await getScoringForm(s.event.id, s.alpha.id);

    expect(result.team).toEqual({
      id: s.alpha.id,
      name: "Alpha",
      tableNumber: "A1",
      description: "Alpha's project",
    });
    expect(result.scores).toEqual({});
    expect(result.comment).toBeNull();
    expect(result.submittedAt).toBeNull();
  });

  it.each<[string, (s: Seeded) => string]>([
    ["a team assigned only to another judge", (s) => s.charlie.id],
    ["a team with no assignment", (s) => s.delta.id],
    ["a team that doesn't exist", () => MISSING_ID],
    ["another event's team", (s) => s.otherEventTeam.id],
    ["a malformed team ID", () => "not-a-cuid"],
  ])("returns the same 404 for %s", async (_label, teamId) => {
    const s = await seed();
    signInAs(s.judge.userId);

    await expect(getScoringForm(s.event.id, teamId(s))).rejects.toMatchObject(
      NOT_FOUND,
    );
  });

  it.each(REJECTED)("rejects %s", async (_label, who) => {
    const s = await seed();
    signInAs(who(s));

    await expect(getScoringForm(s.event.id, s.alpha.id)).rejects.toMatchObject(
      NOT_FOUND,
    );
    expectOneDenial(s.event.id);
  });
});

describe("submitScores", () => {
  it("saves one score per criterion, the comment, and the submission time, then redirects to the judge's list", async () => {
    const s = await seed();
    signInAs(s.judge.userId);
    const before = Date.now();

    await expect(
      submitScores(
        INITIAL_STATE,
        scoreForm(
          s.event.id,
          s.alpha.id,
          { [s.impact.id]: "8", [s.execution.id]: "5" },
          "  Clear pitch  ",
        ),
      ),
    ).rejects.toMatchObject({
      digest: expect.stringMatching(
        new RegExp(`^NEXT_REDIRECT;[a-z]+;/events/${s.event.id}/judge;307;$`),
      ),
    });

    expect(await scoresOf(s.judgeAlpha.id)).toEqual({
      [s.impact.id]: 8,
      [s.execution.id]: 5,
    });
    const saved = await testDb.assignment.findUniqueOrThrow({
      where: { id: s.judgeAlpha.id },
    });
    expect(saved.comment).toBe("Clear pitch");
    expect(saved.submittedAt?.getTime()).toBeGreaterThanOrEqual(before - 1000);
    expect(warn).not.toHaveBeenCalled();
  });

  it("replaces an earlier submission and its time while the event is JUDGING", async () => {
    const s = await seed();
    signInAs(s.judge.userId);

    await expect(
      submitScores(
        INITIAL_STATE,
        scoreForm(s.event.id, s.bravo.id, {
          [s.impact.id]: "10",
          [s.execution.id]: "1",
        }),
      ),
    ).rejects.toMatchObject({
      digest: expect.stringContaining("NEXT_REDIRECT"),
    });

    expect(await scoresOf(s.judgeBravo.id)).toEqual({
      [s.impact.id]: 10,
      [s.execution.id]: 1,
    });
    const saved = await testDb.assignment.findUniqueOrThrow({
      where: { id: s.judgeBravo.id },
    });
    expect(saved.comment).toBeNull();
    expect(saved.submittedAt?.getTime()).toBeGreaterThan(
      new Date("2026-01-15T09:00:00Z").getTime(),
    );
    expect(
      await testDb.score.count({ where: { assignmentId: s.judgeBravo.id } }),
    ).toBe(2);
  });

  it("leaves other judges' assignments and scores alone", async () => {
    const s = await seed();
    signInAs(s.judge.userId);
    const others = await testDb.score.findMany({
      where: { assignment: { judgeId: s.otherJudge.id } },
      orderBy: { id: "asc" },
    });

    await expect(
      submitScores(
        INITIAL_STATE,
        scoreForm(s.event.id, s.alpha.id, {
          [s.impact.id]: "2",
          [s.execution.id]: "2",
        }),
      ),
    ).rejects.toMatchObject({
      digest: expect.stringContaining("NEXT_REDIRECT"),
    });

    expect(
      await testDb.score.findMany({
        where: { assignment: { judgeId: s.otherJudge.id } },
        orderBy: { id: "asc" },
      }),
    ).toEqual(others);
  });

  it.each<EventStatus>(["DRAFT", "CLOSED", "RELEASED"])(
    "refuses a submission while the event is %s, writes nothing, and logs it without personal data",
    async (status) => {
      const s = await seed(status);
      signInAs(s.judge.userId);
      const before = await snapshot();

      const result = await submitScores(
        INITIAL_STATE,
        scoreForm(s.event.id, s.alpha.id, {
          [s.impact.id]: "8",
          [s.execution.id]: "5",
        }),
      );

      expect(result.errors).toEqual([{ code: "submission_locked", path: [] }]);
      expect(await snapshot()).toEqual(before);
      expect(warn).toHaveBeenCalledTimes(1);
      const logged = String(warn.mock.calls[0]?.[0]);
      expect(JSON.parse(logged)).toEqual({
        msg: "submission_locked",
        eventId: s.event.id,
        status,
      });
      expect(logged).not.toContain(s.judge.userId);
      expect(logged).not.toContain(s.judge.id);
    },
  );

  it("waits for a close that is in progress and then refuses, so no scores land after judging closes", async () => {
    const s = await seed();
    signInAs(s.judge.userId);
    const before = await snapshot();

    // The organizer's close: the event row is updated but not committed yet.
    let commitClose!: () => void;
    const closeMayCommit = new Promise<void>((resolve) => {
      commitClose = resolve;
    });
    let closeStarted!: () => void;
    const closeHoldsRow = new Promise<void>((resolve) => {
      closeStarted = resolve;
    });
    const closing = testDb.$transaction(
      async (tx) => {
        await tx.event.update({
          where: { id: s.event.id },
          data: { status: "CLOSED" },
        });
        closeStarted();
        await closeMayCommit;
      },
      { timeout: 10_000 },
    );
    await closeHoldsRow;

    const submitting = submitScores(
      INITIAL_STATE,
      scoreForm(s.event.id, s.alpha.id, {
        [s.impact.id]: "8",
        [s.execution.id]: "5",
      }),
    ).then(
      (state) => ({ state }),
      (error: unknown) => ({ error }),
    );
    const early = await Promise.race([
      submitting.then(() => "finished" as const),
      new Promise<"waiting">((resolve) =>
        setTimeout(() => resolve("waiting"), 1_000),
      ),
    ]);
    commitClose();
    await closing;
    const outcome = await submitting;

    expect(early).toBe("waiting");
    expect(outcome).toEqual({
      state: {
        errors: [{ code: "submission_locked", path: [] }],
        entered: {
          scores: { [s.impact.id]: "8", [s.execution.id]: "5" },
          comment: "",
        },
      },
    });
    expect(await snapshot()).toEqual(before);
  });

  it("returns every score error with what was typed, and writes nothing", async () => {
    const s = await seed();
    signInAs(s.judge.userId);
    const before = await snapshot();

    const result = await submitScores(
      INITIAL_STATE,
      scoreForm(
        s.event.id,
        s.alpha.id,
        { [s.impact.id]: "11", [s.execution.id]: "" },
        "Draft note",
      ),
    );

    expect(result).toEqual({
      errors: [
        { code: "score_out_of_range", path: ["scores", s.impact.id] },
        { code: "score_missing", path: ["scores", s.execution.id] },
      ],
      entered: {
        scores: { [s.impact.id]: "11", [s.execution.id]: "" },
        comment: "Draft note",
      },
    });
    expect(await snapshot()).toEqual(before);
  });

  it(`saves a comment of ${MAX_COMMENT_LENGTH} characters, counting a browser's CRLF line break as one`, async () => {
    const s = await seed();
    signInAs(s.judge.userId);
    // MAX_COMMENT_LENGTH characters once the CRLF becomes LF.
    const half = MAX_COMMENT_LENGTH / 2;
    const typed = `${"x".repeat(half - 1)}\r\n${"y".repeat(half)}`;

    await expect(
      submitScores(
        INITIAL_STATE,
        scoreForm(
          s.event.id,
          s.alpha.id,
          { [s.impact.id]: "8", [s.execution.id]: "5" },
          typed,
        ),
      ),
    ).rejects.toMatchObject({
      digest: expect.stringMatching(/^NEXT_REDIRECT;/),
    });

    const saved = await testDb.assignment.findUniqueOrThrow({
      where: { id: s.judgeAlpha.id },
    });
    expect(saved.comment).toBe(`${"x".repeat(half - 1)}\n${"y".repeat(half)}`);
    expect(saved.comment).toHaveLength(MAX_COMMENT_LENGTH);
  });

  it("returns comment_too_long with what was typed for a longer comment, and writes nothing", async () => {
    const s = await seed();
    signInAs(s.judge.userId);
    const before = await snapshot();
    const typed = "a".repeat(MAX_COMMENT_LENGTH + 1);

    const result = await submitScores(
      INITIAL_STATE,
      scoreForm(
        s.event.id,
        s.alpha.id,
        { [s.impact.id]: "8", [s.execution.id]: "5" },
        typed,
      ),
    );

    expect(result).toEqual({
      errors: [{ code: "comment_too_long", path: ["comment"] }],
      entered: {
        scores: { [s.impact.id]: "8", [s.execution.id]: "5" },
        comment: typed,
      },
    });
    expect(await snapshot()).toEqual(before);
  });

  it("ignores a score for another event's criterion and still requires its own", async () => {
    const s = await seed();
    signInAs(s.judge.userId);
    const foreign = s.otherEventCriteria[0];
    if (!foreign) {
      throw new Error("seed: event B has no criteria");
    }
    const before = await snapshot();

    const result = await submitScores(
      INITIAL_STATE,
      scoreForm(s.event.id, s.alpha.id, {
        [s.impact.id]: "5",
        [foreign.id]: "5",
      }),
    );

    expect(result.errors).toEqual([
      { code: "score_missing", path: ["scores", s.execution.id] },
    ]);
    expect(await snapshot()).toEqual(before);
  });

  it("returns invalid_request for a malformed form and writes nothing", async () => {
    const s = await seed();
    signInAs(s.judge.userId);
    const before = await snapshot();

    const result = await submitScores(
      INITIAL_STATE,
      scoreForm(s.event.id, "not-a-cuid", { [s.impact.id]: "5" }),
    );

    expect(result).toEqual({ errors: [{ code: "invalid_request", path: [] }] });
    expect(await snapshot()).toEqual(before);
  });

  it.each<[string, (s: Seeded) => string]>([
    ["a team assigned only to another judge", (s) => s.charlie.id],
    ["a team with no assignment", (s) => s.delta.id],
    ["a team that doesn't exist", () => MISSING_ID],
    ["another event's team", (s) => s.otherEventTeam.id],
  ])(
    "returns the same 404 for %s and writes nothing",
    async (_label, teamId) => {
      const s = await seed();
      signInAs(s.judge.userId);
      const before = await snapshot();

      await expect(
        submitScores(
          INITIAL_STATE,
          scoreForm(s.event.id, teamId(s), {
            [s.impact.id]: "5",
            [s.execution.id]: "5",
          }),
        ),
      ).rejects.toMatchObject(NOT_FOUND);
      expectNotAssignedDenial(s.event.id);
      expect(await snapshot()).toEqual(before);
    },
  );

  it.each(REJECTED)("rejects %s and writes nothing", async (_label, who) => {
    const s = await seed();
    signInAs(who(s));
    const before = await snapshot();

    await expect(
      submitScores(
        INITIAL_STATE,
        scoreForm(s.event.id, s.alpha.id, {
          [s.impact.id]: "5",
          [s.execution.id]: "5",
        }),
      ),
    ).rejects.toMatchObject(NOT_FOUND);
    expectOneDenial(s.event.id);
    expect(await snapshot()).toEqual(before);
  });

  it("rejects a signed-out caller and writes nothing", async () => {
    const s = await seed();
    const before = await snapshot();

    await expect(
      submitScores(
        INITIAL_STATE,
        scoreForm(s.event.id, s.alpha.id, {
          [s.impact.id]: "5",
          [s.execution.id]: "5",
        }),
      ),
    ).rejects.toThrow("test stub: signed out");
    expect(await snapshot()).toEqual(before);
  });
});
