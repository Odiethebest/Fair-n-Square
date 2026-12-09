import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EventRole } from "@/domain/event-access";
import type { EventStatus } from "@/domain/rubric";
import type { Prisma } from "@/generated/prisma";
import { assignJudges } from "@/server/actions/assignments";
import {
  declareConflict,
  declareOwnConflict,
  removeConflict,
} from "@/server/actions/conflicts";
import { submitScores } from "@/server/actions/judging";
import {
  getConflictsPage,
  getJudgeConflicts,
} from "@/server/queries/conflicts";
import type { ConflictFormState } from "@/server/validation/conflict-form";
import {
  createAssignment,
  createConflict,
  createEvent,
  createMember,
  createTeam,
} from "../factories";
import { signInAs } from "./clerk-stub";
import { testDb } from "./test-db";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const INITIAL_STATE: ConflictFormState = { errors: [] };

/** What Next's real notFound() throws. */
const NOT_FOUND = { digest: "NEXT_HTTP_ERROR_FALLBACK;404" };

const DECLARED = { errors: [], saved: true, assignmentRemoved: false };
const DECLARED_AND_UNASSIGNED = {
  errors: [],
  saved: true,
  assignmentRemoved: true,
};
const REMOVED = { errors: [], saved: true };
const LOCKED = { errors: [{ code: "conflicts_locked", path: [] }] };
const AFTER_SUBMISSION = {
  errors: [{ code: "conflict_after_submission", path: [] }],
};

const T0 = new Date("2026-12-01T09:00:00Z").getTime();
/** A fixed creation time, so join order and team order are known. */
const at = (minute: number) => new Date(T0 + minute * 60_000);

/**
 * Event A in `status`, k = 2: teams Charlie, Alpha, and Bravo, added in that
 * order so name order differs; Alpha has details a judge must not see from
 * this page. Judges 1–3 in join order, an organizer who doesn't judge, and a
 * member of Alpha. Event B with its own organizer, judge, team, and conflict.
 */
async function seed(status: EventStatus = "JUDGING") {
  const event = await createEvent(testDb, {
    name: "Event A",
    status,
    judgesPerTeam: 2,
  });
  const charlie = await createTeam(testDb, {
    eventId: event.id,
    name: "Charlie",
    createdAt: at(1),
  });
  const alpha = await createTeam(testDb, {
    eventId: event.id,
    name: "Alpha",
    description: "Alpha's secret sauce",
    tableNumber: "A1",
    demoUrl: "https://alpha.example/",
    createdAt: at(2),
  });
  const bravo = await createTeam(testDb, {
    eventId: event.id,
    name: "Bravo",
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
  const judge3 = await createMember(testDb, {
    eventId: event.id,
    role: "JUDGE",
    createdAt: at(3),
  });
  const organizer = await createMember(testDb, {
    eventId: event.id,
    role: "ORGANIZER",
    createdAt: at(4),
  });
  const teamMember = await createMember(testDb, {
    eventId: event.id,
    role: "TEAM",
    teamId: alpha.id,
  });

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
  const otherTeam = await createTeam(testDb, { eventId: otherEvent.id });
  await createConflict(testDb, {
    eventId: otherEvent.id,
    judgeId: otherJudge.id,
    teamId: otherTeam.id,
  });

  return {
    event,
    charlie,
    alpha,
    bravo,
    judge1,
    judge2,
    judge3,
    organizer,
    teamMember,
    otherEvent,
    otherOrganizer,
    otherJudge,
    otherTeam,
  };
}

type Seeded = Awaited<ReturnType<typeof seed>>;

/** The judge's form: the event and one team. */
function judgeForm(
  eventId: string,
  teamId: string,
  extra: Record<string, string> = {},
): FormData {
  const data = new FormData();
  data.set("eventId", eventId);
  data.set("teamId", teamId);
  for (const [name, value] of Object.entries(extra)) {
    data.set(name, value);
  }
  return data;
}

/** The organizer's forms: the event, a judge membership, and a team. */
function pairForm(eventId: string, judgeId: string, teamId: string): FormData {
  const data = new FormData();
  data.set("eventId", eventId);
  data.set("judgeId", judgeId);
  data.set("teamId", teamId);
  return data;
}

function eventForm(eventId: string): FormData {
  const data = new FormData();
  data.set("eventId", eventId);
  return data;
}

/** The scoring form, with one score per criterion. */
function scoreForm(
  eventId: string,
  teamId: string,
  criteria: { id: string }[],
): FormData {
  const data = new FormData();
  data.set("eventId", eventId);
  data.set("teamId", teamId);
  for (const criterion of criteria) {
    data.set(`score.${criterion.id}`, "8");
  }
  data.set("comment", "Scored after the conflict");
  return data;
}

/** One event's conflicts, by judge then team. */
async function conflictsIn(eventId: string) {
  const rows = await testDb.conflict.findMany({
    where: { eventId },
    select: { judgeId: true, teamId: true, declaredBy: true },
  });
  return rows.sort(
    (a, b) =>
      a.judgeId.localeCompare(b.judgeId) || a.teamId.localeCompare(b.teamId),
  );
}

/** One event's assignments as judge–team pairs, sorted. */
async function pairsIn(eventId: string) {
  const rows = await testDb.assignment.findMany({
    where: { eventId },
    select: { judgeId: true, teamId: true },
  });
  return rows
    .map(({ judgeId, teamId }) => `${judgeId}/${teamId}`)
    .sort((a, b) => a.localeCompare(b));
}

/** Every assignment, score, and conflict, to show nothing changed. */
async function snapshot() {
  return {
    assignments: await testDb.assignment.findMany({
      orderBy: { id: "asc" },
      select: {
        id: true,
        judgeId: true,
        teamId: true,
        comment: true,
        submittedAt: true,
        updatedAt: true,
      },
    }),
    scores: await testDb.score.findMany({
      orderBy: { id: "asc" },
      select: { id: true, assignmentId: true, criterionId: true, value: true },
    }),
    conflicts: await testDb.conflict.findMany({
      orderBy: { id: "asc" },
      select: {
        id: true,
        eventId: true,
        judgeId: true,
        teamId: true,
        declaredBy: true,
      },
    }),
  };
}

/** An assignment the judge has submitted, with a comment and both scores. */
async function submittedAssignment(s: Seeded, judgeId: string, teamId: string) {
  const assignment = await createAssignment(testDb, {
    eventId: s.event.id,
    judgeId,
    teamId,
    comment: "Strong demo",
    submittedAt: new Date("2026-12-07T10:00:00Z"),
  });
  await testDb.score.createMany({
    data: s.event.criteria.map((criterion, index) => ({
      assignmentId: assignment.id,
      criterionId: criterion.id,
      value: 7 + index,
    })),
  });
  return assignment;
}

/**
 * Runs `work` in a transaction and keeps it open, holding its row locks,
 * until `commit` is called. For tests of what happens while another request
 * is in the middle of its writes.
 */
async function holdTransaction(
  work: (tx: Prisma.TransactionClient) => Promise<void>,
) {
  let commit!: () => void;
  const mayCommit = new Promise<void>((resolve) => {
    commit = resolve;
  });
  let started!: () => void;
  const holding = new Promise<void>((resolve) => {
    started = resolve;
  });
  const done = testDb.$transaction(
    async (tx) => {
      await work(tx);
      started();
      await mayCommit;
    },
    { timeout: 10_000 },
  );
  await holding;
  return { commit, done };
}

/** Settles a call as a value, so a test can inspect a rejection later. */
function settle<T>(
  promise: Promise<T>,
): Promise<{ value: T } | { error: unknown }> {
  return promise.then(
    (value) => ({ value }),
    (error: unknown) => ({ error }),
  );
}

/** "waiting" if `promise` is still pending after a second. */
async function stateAfterASecond(promise: Promise<unknown>) {
  return Promise.race([
    promise.then(() => "finished" as const),
    new Promise<"waiting">((resolve) =>
      setTimeout(() => resolve("waiting"), 1_000),
    ),
  ]);
}

let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  // requireEventRole and the lock log to console.warn; keep the output quiet.
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  warn.mockRestore();
});

function expectLockLogged(eventId: string, status: EventStatus) {
  expect(warn).toHaveBeenCalledWith(
    JSON.stringify({ msg: "conflicts_locked", eventId, status }),
  );
}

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

/** Every authz_denied entry logged so far in this test. */
function denialsLogged(): unknown[] {
  return warn.mock.calls
    .map((call: unknown[]): unknown => JSON.parse(String(call[0])))
    .filter(
      (entry: unknown) =>
        typeof entry === "object" &&
        entry !== null &&
        "msg" in entry &&
        entry.msg === "authz_denied",
    );
}

/**
 * Exactly one authz_denied log for a client judge or team ID that isn't this
 * event's. The entry is matched whole and has requireEventRole's shape (msg,
 * reason, eventId, and the roles the action requires), so it carries no user
 * ID and no client-supplied ID.
 */
function expectResourceDenial(
  eventId: string,
  reason: "judge_not_in_event" | "team_not_in_event",
  required: readonly EventRole[],
) {
  expect(denialsLogged()).toEqual([
    { msg: "authz_denied", reason, eventId, required },
  ]);
}

/**
 * No authz_denied log: a resource removed by a concurrent write is a race,
 * not a client probing another event, so it gets the 404 without a denial.
 */
function expectNoDenial() {
  expect(denialsLogged()).toEqual([]);
}

describe("declareOwnConflict", () => {
  it.each(["DRAFT", "JUDGING"] as const)(
    "stores a conflict declared by the judge for their own membership while the event is %s",
    async (status) => {
      const s = await seed(status);
      signInAs(s.judge1.userId);

      const state = await declareOwnConflict(
        INITIAL_STATE,
        judgeForm(s.event.id, s.alpha.id),
      );

      expect(state).toEqual(DECLARED);
      expect(await conflictsIn(s.event.id)).toEqual([
        { judgeId: s.judge1.id, teamId: s.alpha.id, declaredBy: "JUDGE" },
      ]);
    },
  );

  it("ignores a judge ID sent by the client: the conflict is always the caller's", async () => {
    const s = await seed();
    signInAs(s.judge1.userId);

    await declareOwnConflict(
      INITIAL_STATE,
      judgeForm(s.event.id, s.alpha.id, { judgeId: s.judge2.id }),
    );

    expect(await conflictsIn(s.event.id)).toEqual([
      { judgeId: s.judge1.id, teamId: s.alpha.id, declaredBy: "JUDGE" },
    ]);
  });

  it("doesn't create a duplicate when the judge declares the same team twice", async () => {
    const s = await seed();
    signInAs(s.judge1.userId);

    const first = await declareOwnConflict(
      INITIAL_STATE,
      judgeForm(s.event.id, s.alpha.id),
    );
    const second = await declareOwnConflict(
      INITIAL_STATE,
      judgeForm(s.event.id, s.alpha.id),
    );

    expect(first).toEqual(DECLARED);
    expect(second).toEqual(DECLARED);
    expect(await conflictsIn(s.event.id)).toEqual([
      { judgeId: s.judge1.id, teamId: s.alpha.id, declaredBy: "JUDGE" },
    ]);
  });

  it("keeps the organizer's conflict for the pair instead of adding a second one", async () => {
    const s = await seed();
    await createConflict(testDb, {
      eventId: s.event.id,
      judgeId: s.judge1.id,
      teamId: s.alpha.id,
      declaredBy: "ORGANIZER",
    });
    signInAs(s.judge1.userId);

    const state = await declareOwnConflict(
      INITIAL_STATE,
      judgeForm(s.event.id, s.alpha.id),
    );

    expect(state).toEqual(DECLARED);
    expect(await conflictsIn(s.event.id)).toEqual([
      { judgeId: s.judge1.id, teamId: s.alpha.id, declaredBy: "ORGANIZER" },
    ]);
  });

  it("removes the judge's unsubmitted assignment to the team in the same step, and no other", async () => {
    const s = await seed();
    await createAssignment(testDb, {
      eventId: s.event.id,
      judgeId: s.judge1.id,
      teamId: s.alpha.id,
    });
    await createAssignment(testDb, {
      eventId: s.event.id,
      judgeId: s.judge2.id,
      teamId: s.alpha.id,
    });
    await createAssignment(testDb, {
      eventId: s.event.id,
      judgeId: s.judge1.id,
      teamId: s.bravo.id,
    });
    signInAs(s.judge1.userId);

    const state = await declareOwnConflict(
      INITIAL_STATE,
      judgeForm(s.event.id, s.alpha.id),
    );

    expect(state).toEqual(DECLARED_AND_UNASSIGNED);
    expect(await pairsIn(s.event.id)).toEqual(
      [`${s.judge2.id}/${s.alpha.id}`, `${s.judge1.id}/${s.bravo.id}`].sort(
        (a, b) => a.localeCompare(b),
      ),
    );
    expect(await conflictsIn(s.event.id)).toEqual([
      { judgeId: s.judge1.id, teamId: s.alpha.id, declaredBy: "JUDGE" },
    ]);
  });

  it("refuses a conflict on a team the judge has already submitted, and keeps the submission and its scores", async () => {
    const s = await seed();
    await submittedAssignment(s, s.judge1.id, s.alpha.id);
    const before = await snapshot();
    signInAs(s.judge1.userId);

    const state = await declareOwnConflict(
      INITIAL_STATE,
      judgeForm(s.event.id, s.alpha.id),
    );

    expect(state).toEqual(AFTER_SUBMISSION);
    expect(await snapshot()).toEqual(before);
  });

  it.each(["CLOSED", "RELEASED"] as const)(
    "refuses once the event is %s, changes nothing, and logs it",
    async (status) => {
      const s = await seed(status);
      await createAssignment(testDb, {
        eventId: s.event.id,
        judgeId: s.judge1.id,
        teamId: s.alpha.id,
      });
      const before = await snapshot();
      signInAs(s.judge1.userId);

      const state = await declareOwnConflict(
        INITIAL_STATE,
        judgeForm(s.event.id, s.alpha.id),
      );

      expect(state).toEqual(LOCKED);
      expect(await snapshot()).toEqual(before);
      expectLockLogged(s.event.id, status);
    },
  );

  it("rejects a team of another event with the 404 and changes nothing", async () => {
    const s = await seed();
    const before = await snapshot();
    signInAs(s.judge1.userId);

    await expect(
      declareOwnConflict(INITIAL_STATE, judgeForm(s.event.id, s.otherTeam.id)),
    ).rejects.toMatchObject(NOT_FOUND);
    expectResourceDenial(s.event.id, "team_not_in_event", ["JUDGE"]);
    expect(await snapshot()).toEqual(before);
  });

  it("returns the 404 without a denial log when the judge's membership is removed after the role check", async () => {
    const s = await seed();
    signInAs(s.judge1.userId);
    // Removes the membership right after requireEventRole reads it, as an
    // organizer could between that read and the action's own.
    const findMany = testDb.eventMember.findMany.bind(testDb.eventMember);
    const removeAfterRead = vi
      .spyOn(testDb.eventMember, "findMany")
      .mockImplementationOnce((async (args: never) => {
        const rows = await findMany(args);
        await testDb.eventMember.delete({ where: { id: s.judge1.id } });
        return rows;
      }) as never);

    try {
      await expect(
        declareOwnConflict(INITIAL_STATE, judgeForm(s.event.id, s.alpha.id)),
      ).rejects.toMatchObject(NOT_FOUND);
    } finally {
      removeAfterRead.mockRestore();
    }
    expectNoDenial();
    expect(await conflictsIn(s.event.id)).toEqual([]);
  });

  it("refuses a malformed team ID with invalid_request and changes nothing", async () => {
    const s = await seed();
    const before = await snapshot();
    signInAs(s.judge1.userId);

    const state = await declareOwnConflict(
      INITIAL_STATE,
      judgeForm(s.event.id, "not-a-cuid"),
    );

    expect(state).toEqual({ errors: [{ code: "invalid_request", path: [] }] });
    expect(await snapshot()).toEqual(before);
  });

  it("waits for a score submission in progress, then refuses, so the new scores stay", async () => {
    const s = await seed();
    const assignment = await createAssignment(testDb, {
      eventId: s.event.id,
      judgeId: s.judge1.id,
      teamId: s.alpha.id,
    });
    signInAs(s.judge1.userId);

    // A submission's writes, holding the event row lock as submitScores does.
    const submission = await holdTransaction(async (tx) => {
      await tx.event.updateMany({
        where: { id: s.event.id, status: "JUDGING" },
        data: { status: "JUDGING" },
      });
      await tx.assignment.update({
        where: { id: assignment.id },
        data: { comment: "Submitted first", submittedAt: new Date() },
      });
      await tx.score.createMany({
        data: s.event.criteria.map((criterion) => ({
          assignmentId: assignment.id,
          criterionId: criterion.id,
          value: 9,
        })),
      });
    });

    const declaring = settle(
      declareOwnConflict(INITIAL_STATE, judgeForm(s.event.id, s.alpha.id)),
    );
    const early = await stateAfterASecond(declaring);
    submission.commit();
    await submission.done;
    const outcome = await declaring;

    expect(early).toBe("waiting");
    expect(outcome).toEqual({ value: AFTER_SUBMISSION });
    const kept = await testDb.assignment.findUniqueOrThrow({
      where: { id: assignment.id },
      select: { comment: true, submittedAt: true, scores: true },
    });
    expect(kept.comment).toBe("Submitted first");
    expect(kept.submittedAt).not.toBeNull();
    expect(kept.scores).toHaveLength(s.event.criteria.length);
    expect(await conflictsIn(s.event.id)).toEqual([]);
  });

  it("rolls back the assignment's removal when the conflict can't be written, so both happen or neither", async () => {
    const s = await seed();
    const assignment = await createAssignment(testDb, {
      eventId: s.event.id,
      judgeId: s.judge1.id,
      teamId: s.alpha.id,
    });
    signInAs(s.judge1.userId);

    // A writer that skips the event lock (as the demo seed does) inserts the
    // same pair first; its row isn't visible until it commits, so the
    // action's own insert fails on the unique index after it has already
    // deleted the assignment.
    const rival = await holdTransaction(async (tx) => {
      await tx.conflict.create({
        data: {
          eventId: s.event.id,
          judgeId: s.judge1.id,
          teamId: s.alpha.id,
          declaredBy: "ORGANIZER",
        },
      });
    });

    const declaring = settle(
      declareOwnConflict(INITIAL_STATE, judgeForm(s.event.id, s.alpha.id)),
    );
    const early = await stateAfterASecond(declaring);
    rival.commit();
    await rival.done;
    const outcome = await declaring;

    expect(early).toBe("waiting");
    expect(outcome).toEqual({ value: DECLARED });
    expect(
      await testDb.assignment.findUnique({ where: { id: assignment.id } }),
    ).not.toBeNull();
    expect(await conflictsIn(s.event.id)).toEqual([
      { judgeId: s.judge1.id, teamId: s.alpha.id, declaredBy: "ORGANIZER" },
    ]);
  });
});

describe("submitScores after a conflict", () => {
  it("rejects a submission for a team the judge has since declared a conflict with, and saves no score", async () => {
    const s = await seed();
    await createAssignment(testDb, {
      eventId: s.event.id,
      judgeId: s.judge1.id,
      teamId: s.alpha.id,
    });
    signInAs(s.judge1.userId);
    await declareOwnConflict(INITIAL_STATE, judgeForm(s.event.id, s.alpha.id));

    await expect(
      submitScores(
        { errors: [] },
        scoreForm(s.event.id, s.alpha.id, s.event.criteria),
      ),
    ).rejects.toMatchObject(NOT_FOUND);
    expect(await testDb.score.count()).toBe(0);
  });

  it("rejects a submission that read its assignment before a conflict removed it, and saves no score", async () => {
    const s = await seed();
    const assignment = await createAssignment(testDb, {
      eventId: s.event.id,
      judgeId: s.judge1.id,
      teamId: s.alpha.id,
    });
    signInAs(s.judge1.userId);

    // A declaration's writes, holding the event row lock as the conflict
    // actions do: the assignment is gone once it commits.
    const declaration = await holdTransaction(async (tx) => {
      await tx.event.updateMany({
        where: { id: s.event.id, status: { in: ["DRAFT", "JUDGING"] } },
        data: { updatedAt: new Date() },
      });
      await tx.assignment.delete({ where: { id: assignment.id } });
      await tx.conflict.create({
        data: {
          eventId: s.event.id,
          judgeId: s.judge1.id,
          teamId: s.alpha.id,
          declaredBy: "JUDGE",
        },
      });
    });

    const submitting = settle(
      submitScores(
        { errors: [] },
        scoreForm(s.event.id, s.alpha.id, s.event.criteria),
      ),
    );
    const early = await stateAfterASecond(submitting);
    declaration.commit();
    await declaration.done;
    const outcome = await submitting;

    expect(early).toBe("waiting");
    expect(outcome).toEqual({ error: expect.objectContaining(NOT_FOUND) });
    expectNoDenial();
    expect(await testDb.score.count()).toBe(0);
    expect(await conflictsIn(s.event.id)).toEqual([
      { judgeId: s.judge1.id, teamId: s.alpha.id, declaredBy: "JUDGE" },
    ]);
  });
});

describe("getJudgeConflicts", () => {
  it("lists every team of the event by name, with only the judge's own conflicts and no team details", async () => {
    const s = await seed();
    await createConflict(testDb, {
      eventId: s.event.id,
      judgeId: s.judge1.id,
      teamId: s.alpha.id,
      declaredBy: "JUDGE",
    });
    await createConflict(testDb, {
      eventId: s.event.id,
      judgeId: s.judge1.id,
      teamId: s.charlie.id,
      declaredBy: "ORGANIZER",
    });
    await createConflict(testDb, {
      eventId: s.event.id,
      judgeId: s.judge2.id,
      teamId: s.bravo.id,
      declaredBy: "JUDGE",
    });
    signInAs(s.judge1.userId);

    expect(await getJudgeConflicts(s.event.id)).toEqual({
      eventId: s.event.id,
      eventName: "Event A",
      status: "JUDGING",
      canEdit: true,
      teams: [
        { teamId: s.alpha.id, name: "Alpha", conflict: "JUDGE" },
        { teamId: s.bravo.id, name: "Bravo", conflict: null },
        { teamId: s.charlie.id, name: "Charlie", conflict: "ORGANIZER" },
      ],
    });
  });

  it("shows another judge only their own conflicts", async () => {
    const s = await seed();
    await createConflict(testDb, {
      eventId: s.event.id,
      judgeId: s.judge1.id,
      teamId: s.alpha.id,
    });
    signInAs(s.judge2.userId);

    const page = await getJudgeConflicts(s.event.id);

    expect(page.teams.map((team) => team.conflict)).toEqual([null, null, null]);
  });

  it.each([
    ["DRAFT", true],
    ["JUDGING", true],
    ["CLOSED", false],
    ["RELEASED", false],
  ] as const)("in %s, canEdit is %s", async (status, canEdit) => {
    const s = await seed(status);
    signInAs(s.judge1.userId);

    const page = await getJudgeConflicts(s.event.id);

    expect(page.status).toBe(status);
    expect(page.canEdit).toBe(canEdit);
  });
});

describe("declareConflict (organizer)", () => {
  it.each(["DRAFT", "JUDGING"] as const)(
    "stores a conflict declared by the organizer for any judge–team pair while the event is %s",
    async (status) => {
      const s = await seed(status);
      signInAs(s.organizer.userId);

      const state = await declareConflict(
        INITIAL_STATE,
        pairForm(s.event.id, s.judge2.id, s.charlie.id),
      );

      expect(state).toEqual(DECLARED);
      expect(await conflictsIn(s.event.id)).toEqual([
        { judgeId: s.judge2.id, teamId: s.charlie.id, declaredBy: "ORGANIZER" },
      ]);
    },
  );

  it("doesn't create a duplicate, and keeps the judge's own declaration", async () => {
    const s = await seed();
    await createConflict(testDb, {
      eventId: s.event.id,
      judgeId: s.judge1.id,
      teamId: s.alpha.id,
      declaredBy: "JUDGE",
    });
    signInAs(s.organizer.userId);

    const onJudges = await declareConflict(
      INITIAL_STATE,
      pairForm(s.event.id, s.judge1.id, s.alpha.id),
    );
    const first = await declareConflict(
      INITIAL_STATE,
      pairForm(s.event.id, s.judge2.id, s.bravo.id),
    );
    const again = await declareConflict(
      INITIAL_STATE,
      pairForm(s.event.id, s.judge2.id, s.bravo.id),
    );

    expect([onJudges, first, again]).toEqual([DECLARED, DECLARED, DECLARED]);
    expect(await conflictsIn(s.event.id)).toEqual(
      [
        { judgeId: s.judge1.id, teamId: s.alpha.id, declaredBy: "JUDGE" },
        { judgeId: s.judge2.id, teamId: s.bravo.id, declaredBy: "ORGANIZER" },
      ].sort(
        (a, b) =>
          a.judgeId.localeCompare(b.judgeId) ||
          a.teamId.localeCompare(b.teamId),
      ),
    );
  });

  it("removes the pair's unsubmitted assignment in the same step", async () => {
    const s = await seed();
    await createAssignment(testDb, {
      eventId: s.event.id,
      judgeId: s.judge2.id,
      teamId: s.charlie.id,
    });
    await createAssignment(testDb, {
      eventId: s.event.id,
      judgeId: s.judge3.id,
      teamId: s.charlie.id,
    });
    signInAs(s.organizer.userId);

    const state = await declareConflict(
      INITIAL_STATE,
      pairForm(s.event.id, s.judge2.id, s.charlie.id),
    );

    expect(state).toEqual(DECLARED_AND_UNASSIGNED);
    expect(await pairsIn(s.event.id)).toEqual([
      `${s.judge3.id}/${s.charlie.id}`,
    ]);
  });

  it("refuses a pair whose assignment is submitted, and keeps the submission and its scores", async () => {
    const s = await seed();
    await submittedAssignment(s, s.judge2.id, s.charlie.id);
    const before = await snapshot();
    signInAs(s.organizer.userId);

    const state = await declareConflict(
      INITIAL_STATE,
      pairForm(s.event.id, s.judge2.id, s.charlie.id),
    );

    expect(state).toEqual(AFTER_SUBMISSION);
    expect(await snapshot()).toEqual(before);
  });

  const NOT_A_JUDGE_HERE: [
    string,
    (s: Seeded) => [string, string],
    "judge_not_in_event" | "team_not_in_event",
  ][] = [
    [
      "an organizer's membership",
      (s) => [s.organizer.id, s.alpha.id],
      "judge_not_in_event",
    ],
    [
      "a team member's membership",
      (s) => [s.teamMember.id, s.alpha.id],
      "judge_not_in_event",
    ],
    [
      "a judge of another event",
      (s) => [s.otherJudge.id, s.alpha.id],
      "judge_not_in_event",
    ],
    [
      "a membership ID that doesn't exist",
      (s) => ["ckmissing0000000000000001", s.alpha.id],
      "judge_not_in_event",
    ],
    [
      "a team of another event",
      (s) => [s.judge1.id, s.otherTeam.id],
      "team_not_in_event",
    ],
  ];

  it.each(NOT_A_JUDGE_HERE)(
    "rejects %s with the 404, logs it, and changes nothing",
    async (_label, pair, reason) => {
      const s = await seed();
      const before = await snapshot();
      signInAs(s.organizer.userId);
      const [judgeId, teamId] = pair(s);

      await expect(
        declareConflict(INITIAL_STATE, pairForm(s.event.id, judgeId, teamId)),
      ).rejects.toMatchObject(NOT_FOUND);
      expectResourceDenial(s.event.id, reason, ["ORGANIZER"]);
      expect(await snapshot()).toEqual(before);
    },
  );

  it("refuses a malformed judge ID with invalid_request and changes nothing", async () => {
    const s = await seed();
    const before = await snapshot();
    signInAs(s.organizer.userId);

    const state = await declareConflict(
      INITIAL_STATE,
      pairForm(s.event.id, "not-a-cuid", s.alpha.id),
    );

    expect(state).toEqual({ errors: [{ code: "invalid_request", path: [] }] });
    expect(await snapshot()).toEqual(before);
  });

  it.each(["CLOSED", "RELEASED"] as const)(
    "refuses once the event is %s, changes nothing, and logs it",
    async (status) => {
      const s = await seed(status);
      await createAssignment(testDb, {
        eventId: s.event.id,
        judgeId: s.judge2.id,
        teamId: s.charlie.id,
      });
      const before = await snapshot();
      signInAs(s.organizer.userId);

      const state = await declareConflict(
        INITIAL_STATE,
        pairForm(s.event.id, s.judge2.id, s.charlie.id),
      );

      expect(state).toEqual(LOCKED);
      expect(await snapshot()).toEqual(before);
      expectLockLogged(s.event.id, status);
    },
  );
});

describe("removeConflict (organizer)", () => {
  it("removes a judge's and an organizer's conflict, and leaves the others", async () => {
    const s = await seed();
    await createConflict(testDb, {
      eventId: s.event.id,
      judgeId: s.judge1.id,
      teamId: s.alpha.id,
      declaredBy: "JUDGE",
    });
    await createConflict(testDb, {
      eventId: s.event.id,
      judgeId: s.judge2.id,
      teamId: s.charlie.id,
      declaredBy: "ORGANIZER",
    });
    await createConflict(testDb, {
      eventId: s.event.id,
      judgeId: s.judge3.id,
      teamId: s.bravo.id,
    });
    signInAs(s.organizer.userId);

    const judges = await removeConflict(
      INITIAL_STATE,
      pairForm(s.event.id, s.judge1.id, s.alpha.id),
    );
    const organizers = await removeConflict(
      INITIAL_STATE,
      pairForm(s.event.id, s.judge2.id, s.charlie.id),
    );

    expect([judges, organizers]).toEqual([REMOVED, REMOVED]);
    expect(await conflictsIn(s.event.id)).toEqual([
      { judgeId: s.judge3.id, teamId: s.bravo.id, declaredBy: "JUDGE" },
    ]);
    expect(await conflictsIn(s.otherEvent.id)).toHaveLength(1);
  });

  it("succeeds and changes nothing when the pair has no conflict", async () => {
    const s = await seed();
    const before = await snapshot();
    signInAs(s.organizer.userId);

    const state = await removeConflict(
      INITIAL_STATE,
      pairForm(s.event.id, s.judge1.id, s.alpha.id),
    );

    expect(state).toEqual(REMOVED);
    expect(await snapshot()).toEqual(before);
  });

  it("rejects another event's judge and team with the 404 and leaves that event's conflict", async () => {
    const s = await seed();
    const before = await snapshot();
    signInAs(s.organizer.userId);

    await expect(
      removeConflict(
        INITIAL_STATE,
        pairForm(s.event.id, s.otherJudge.id, s.otherTeam.id),
      ),
    ).rejects.toMatchObject(NOT_FOUND);
    // The judge is checked first, and notFound() ends the request there.
    expectResourceDenial(s.event.id, "judge_not_in_event", ["ORGANIZER"]);
    expect(await snapshot()).toEqual(before);
  });

  it.each(["CLOSED", "RELEASED"] as const)(
    "refuses once the event is %s, changes nothing, and logs it",
    async (status) => {
      const s = await seed(status);
      await createConflict(testDb, {
        eventId: s.event.id,
        judgeId: s.judge1.id,
        teamId: s.alpha.id,
      });
      const before = await snapshot();
      signInAs(s.organizer.userId);

      const state = await removeConflict(
        INITIAL_STATE,
        pairForm(s.event.id, s.judge1.id, s.alpha.id),
      );

      expect(state).toEqual(LOCKED);
      expect(await snapshot()).toEqual(before);
      expectLockLogged(s.event.id, status);
    },
  );
});

describe("getConflictsPage", () => {
  it("gives the organizer every judge by number, every team in the order added, and the event's conflicts", async () => {
    const s = await seed();
    // The organizer also judges: their judge membership joined fourth.
    const organizerAsJudge = await createMember(testDb, {
      eventId: s.event.id,
      role: "JUDGE",
      userId: s.organizer.userId,
      createdAt: at(5),
    });
    await createConflict(testDb, {
      eventId: s.event.id,
      judgeId: s.judge2.id,
      teamId: s.bravo.id,
      declaredBy: "JUDGE",
    });
    await createConflict(testDb, {
      eventId: s.event.id,
      judgeId: s.judge1.id,
      teamId: s.alpha.id,
      declaredBy: "JUDGE",
    });
    await createConflict(testDb, {
      eventId: s.event.id,
      judgeId: s.judge1.id,
      teamId: s.charlie.id,
      declaredBy: "ORGANIZER",
    });
    signInAs(s.organizer.userId);

    expect(await getConflictsPage(s.event.id)).toEqual({
      id: s.event.id,
      name: "Event A",
      status: "JUDGING",
      canEdit: true,
      judges: [
        { id: s.judge1.id, number: 1, isYou: false },
        { id: s.judge2.id, number: 2, isYou: false },
        { id: s.judge3.id, number: 3, isYou: false },
        { id: organizerAsJudge.id, number: 4, isYou: true },
      ],
      teams: [
        { id: s.charlie.id, name: "Charlie" },
        { id: s.alpha.id, name: "Alpha" },
        { id: s.bravo.id, name: "Bravo" },
      ],
      conflicts: [
        {
          judgeId: s.judge1.id,
          judgeNumber: 1,
          teamId: s.charlie.id,
          teamName: "Charlie",
          declaredBy: "ORGANIZER",
        },
        {
          judgeId: s.judge1.id,
          judgeNumber: 1,
          teamId: s.alpha.id,
          teamName: "Alpha",
          declaredBy: "JUDGE",
        },
        {
          judgeId: s.judge2.id,
          judgeNumber: 2,
          teamId: s.bravo.id,
          teamName: "Bravo",
          declaredBy: "JUDGE",
        },
      ],
    });
  });

  it.each([
    ["CLOSED", false],
    ["RELEASED", false],
  ] as const)("in %s, canEdit is %s", async (status, canEdit) => {
    const s = await seed(status);
    signInAs(s.organizer.userId);

    expect((await getConflictsPage(s.event.id)).canEdit).toBe(canEdit);
  });
});

describe("automatic assignment respects declared conflicts (#43)", () => {
  it("never assigns a pair the organizer declared before the run", async () => {
    const s = await seed("DRAFT");
    signInAs(s.organizer.userId);
    await declareConflict(
      INITIAL_STATE,
      pairForm(s.event.id, s.judge1.id, s.alpha.id),
    );
    expect(await conflictsIn(s.event.id)).toHaveLength(1);

    await assignJudges({ errors: [] }, eventForm(s.event.id));

    const pairs = await pairsIn(s.event.id);
    expect(pairs).toHaveLength(6);
    expect(pairs).not.toContain(`${s.judge1.id}/${s.alpha.id}`);
  });

  it("re-fills the gap a judge's conflict left with another judge, never the conflicted one, and keeps every other pair", async () => {
    const s = await seed("JUDGING");
    signInAs(s.organizer.userId);
    await assignJudges({ errors: [] }, eventForm(s.event.id));
    const before = await pairsIn(s.event.id);
    const onAlpha = before
      .filter((pair) => pair.endsWith(`/${s.alpha.id}`))
      .map((pair) => pair.split("/")[0]);
    const judges = [s.judge1, s.judge2, s.judge3];
    const conflicted = judges.find((judge) => judge.id === onAlpha[0]);
    if (!conflicted) {
      throw new Error("Alpha has no judge after the first run");
    }

    signInAs(conflicted.userId);
    const state = await declareOwnConflict(
      INITIAL_STATE,
      judgeForm(s.event.id, s.alpha.id),
    );
    expect(state).toEqual(DECLARED_AND_UNASSIGNED);

    signInAs(s.organizer.userId);
    const rerun = await assignJudges({ errors: [] }, eventForm(s.event.id));

    const after = await pairsIn(s.event.id);
    expect(rerun).toEqual({ errors: [], added: 1 });
    expect(after).not.toContain(`${conflicted.id}/${s.alpha.id}`);
    expect(
      after.filter((pair) => pair.endsWith(`/${s.alpha.id}`)),
    ).toHaveLength(2);
    const kept = before.filter(
      (pair) => pair !== `${conflicted.id}/${s.alpha.id}`,
    );
    for (const pair of kept) {
      expect(after).toContain(pair);
    }
  });
});

/** Seeds Event A with a conflict and an assignment a wrong caller could change. */
async function seedWithData() {
  const s = await seed();
  await createConflict(testDb, {
    eventId: s.event.id,
    judgeId: s.judge2.id,
    teamId: s.bravo.id,
  });
  await createAssignment(testDb, {
    eventId: s.event.id,
    judgeId: s.judge1.id,
    teamId: s.alpha.id,
  });
  return s;
}

type EntryPoint = [string, (s: Seeded, eventId: string) => Promise<unknown>];

const JUDGE_ENTRY_POINTS: EntryPoint[] = [
  [
    "declareOwnConflict",
    (s, eventId) =>
      declareOwnConflict(INITIAL_STATE, judgeForm(eventId, s.alpha.id)),
  ],
  ["getJudgeConflicts", (_s, eventId) => getJudgeConflicts(eventId)],
];

const ORGANIZER_ENTRY_POINTS: EntryPoint[] = [
  [
    "declareConflict",
    (s, eventId) =>
      declareConflict(
        INITIAL_STATE,
        pairForm(eventId, s.judge1.id, s.alpha.id),
      ),
  ],
  [
    "removeConflict",
    (s, eventId) =>
      removeConflict(INITIAL_STATE, pairForm(eventId, s.judge2.id, s.bravo.id)),
  ],
  ["getConflictsPage", (_s, eventId) => getConflictsPage(eventId)],
];

const REJECTED_FOR_JUDGE_PAGES: [string, (s: Seeded) => string][] = [
  ["a team member of the event", (s) => s.teamMember.userId],
  ["an organizer of the event who isn't a judge", (s) => s.organizer.userId],
  ["a signed-in user who isn't a member", () => "user_not_a_member"],
  ["a judge of another event", (s) => s.otherJudge.userId],
  ["an organizer of another event", (s) => s.otherOrganizer.userId],
];

const REJECTED_FOR_ORGANIZER_PAGES: [string, (s: Seeded) => string][] = [
  ["a judge of the event", (s) => s.judge1.userId],
  ["a team member of the event", (s) => s.teamMember.userId],
  ["a signed-in user who isn't a member", () => "user_not_a_member"],
  ["an organizer of another event", (s) => s.otherOrganizer.userId],
  ["a judge of another event", (s) => s.otherJudge.userId],
];

describe.each([
  ...JUDGE_ENTRY_POINTS.map(
    ([name, call]) => [name, call, REJECTED_FOR_JUDGE_PAGES] as const,
  ),
  ...ORGANIZER_ENTRY_POINTS.map(
    ([name, call]) => [name, call, REJECTED_FOR_ORGANIZER_PAGES] as const,
  ),
])("%s authorization", (_name, call, rejected) => {
  it.each(rejected)(
    "rejects %s with the 404, logs one denial, and changes nothing",
    async (_label, who) => {
      const s = await seedWithData();
      const before = await snapshot();
      signInAs(who(s));

      await expect(call(s, s.event.id)).rejects.toMatchObject(NOT_FOUND);
      expectOneDenial(s.event.id);
      expect(await snapshot()).toEqual(before);
    },
  );

  it("rejects a malformed event ID with the same 404", async () => {
    const s = await seedWithData();
    const before = await snapshot();
    signInAs(s.organizer.userId);

    await expect(call(s, "not-a-cuid")).rejects.toMatchObject(NOT_FOUND);
    expect(await snapshot()).toEqual(before);
  });

  it("rejects a signed-out caller and changes nothing", async () => {
    const s = await seedWithData();
    const before = await snapshot();

    await expect(call(s, s.event.id)).rejects.toThrow("test stub: signed out");
    expect(await snapshot()).toEqual(before);
  });
});
