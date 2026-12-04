import { assert, describe, expect, it } from "vitest";
import {
  DEFAULT_JUDGES_PER_TEAM,
  DEFAULT_SCALE_MAX,
  DEFAULT_SCALE_MIN,
  validateEventDraft,
} from "@/domain/rubric";
import { weightedScore } from "@/domain/scoring";
import { getManageEvent, listMyEvents } from "@/server/queries/events";
import { DEMO_EVENT_ID, seedDemoEvent } from "../../prisma/seed.mjs";
import {
  createAssignment,
  createConflict,
  createEvent,
  createMember,
  createTeam,
} from "../factories";
import { signInAs } from "./clerk-stub";
import { testDb } from "./test-db";

/** Stands in for the developer's own Clerk user ID (`SEED_USER_ID`). */
const DEVELOPER = "user_seedtester";
const NOW = new Date("2026-12-05T18:00:00Z");

// Anomaly thresholds from docs/claude/domain-rules.md. The anomaly flags
// (#44) aren't in src/domain yet, so the test states them here.
const FLAT_MIN_SUBMISSIONS = 3;
const OUTLIER_MIN_OTHER_JUDGES = 2;
const OUTLIER_SHARE_OF_RANGE = 0.3;

function seed() {
  return seedDemoEvent(testDb, { userId: DEVELOPER, now: NOW });
}

/** The demo event with every row the tests look at; fails if there is none. */
async function loadDemo() {
  const demo = await testDb.event.findUnique({
    where: { id: DEMO_EVENT_ID },
    include: {
      criteria: { orderBy: { position: "asc" } },
      members: true,
      teams: true,
      conflicts: true,
      assignments: { include: { scores: true } },
    },
  });
  assert(demo !== null, "the seed wrote the demo event");
  return demo;
}

async function countRows() {
  return {
    events: await testDb.event.count(),
    criteria: await testDb.criterion.count(),
    members: await testDb.eventMember.count(),
    teams: await testDb.team.count(),
    invites: await testDb.invite.count(),
    conflicts: await testDb.conflict.count(),
    assignments: await testDb.assignment.count(),
    scores: await testDb.score.count(),
  };
}

function mean(values: readonly number[]): number {
  return values.reduce((sum, x) => sum + x, 0) / values.length;
}

describe("seedDemoEvent", () => {
  it("creates a JUDGING event with a valid rubric, at least 6 teams, 4 judges, and k judges per team", async () => {
    await seed();
    const demo = await loadDemo();

    expect(demo.status).toBe("JUDGING");
    expect(demo.judgesPerTeam).toBe(DEFAULT_JUDGES_PER_TEAM);
    expect([demo.scaleMin, demo.scaleMax]).toEqual([
      DEFAULT_SCALE_MIN,
      DEFAULT_SCALE_MAX,
    ]);
    const draft = validateEventDraft({
      name: demo.name,
      judgesPerTeam: demo.judgesPerTeam,
      scaleMin: demo.scaleMin,
      scaleMax: demo.scaleMax,
      criteria: demo.criteria.map(({ name, weight }) => ({ name, weight })),
    });
    expect(draft).toMatchObject({ ok: true });

    expect(demo.teams.length).toBeGreaterThanOrEqual(6);
    const judgeIds = new Set(
      demo.members.filter((m) => m.role === "JUDGE").map((m) => m.id),
    );
    expect(judgeIds.size).toBe(4);
    for (const team of demo.teams) {
      const judges = demo.assignments
        .filter((a) => a.teamId === team.id)
        .map((a) => a.judgeId);
      expect(new Set(judges).size, team.name).toBe(demo.judgesPerTeam);
      expect(judges, team.name).toHaveLength(demo.judgesPerTeam);
      for (const judgeId of judges) {
        expect(judgeIds.has(judgeId), team.name).toBe(true);
      }
    }
  });

  it("mixes submitted and unsubmitted assignments, with one flat judge and one outlier", async () => {
    await seed();
    const demo = await loadDemo();

    const submitted = demo.assignments.filter((a) => a.submittedAt !== null);
    const pending = demo.assignments.filter((a) => a.submittedAt === null);
    expect(submitted.length).toBeGreaterThan(0);
    expect(pending.length).toBeGreaterThan(0);

    const criterionIds = demo.criteria.map((c) => c.id).sort();
    for (const assignment of submitted) {
      expect(assignment.scores.map((s) => s.criterionId).sort()).toEqual(
        criterionIds,
      );
      for (const { value } of assignment.scores) {
        expect(Number.isInteger(value)).toBe(true);
        expect(value).toBeGreaterThanOrEqual(demo.scaleMin);
        expect(value).toBeLessThanOrEqual(demo.scaleMax);
      }
    }
    for (const assignment of pending) {
      expect(assignment.scores).toEqual([]);
      expect(assignment.comment).toBeNull();
    }

    const weights = new Map(demo.criteria.map((c) => [c.id, c.weight]));
    const scored = submitted.map((a) => ({
      judgeId: a.judgeId,
      teamId: a.teamId,
      weighted: weightedScore(
        a.scores.map((s) => ({
          weight: weights.get(s.criterionId) ?? Number.NaN,
          score: s.value,
        })),
      ),
    }));

    const byJudge = Map.groupBy(scored, (s) => s.judgeId);
    const flatJudges = [...byJudge.values()].filter(
      (scores) =>
        scores.length >= FLAT_MIN_SUBMISSIONS &&
        scores.every((s) => s.weighted === scores[0].weighted),
    );
    expect(flatJudges).toHaveLength(1);

    const threshold = OUTLIER_SHARE_OF_RANGE * (demo.scaleMax - demo.scaleMin);
    const outliers = scored.filter((score) => {
      const others = scored
        .filter((o) => o.teamId === score.teamId && o.judgeId !== score.judgeId)
        .map((o) => o.weighted);
      return (
        others.length >= OUTLIER_MIN_OTHER_JUDGES &&
        Math.abs(score.weighted - mean(others)) >= threshold
      );
    });
    expect(outliers).toHaveLength(1);
  });

  it("declares conflicts from both sources, and no conflicted pair is assigned", async () => {
    await seed();
    const demo = await loadDemo();

    expect(new Set(demo.conflicts.map((c) => c.declaredBy))).toEqual(
      new Set(["JUDGE", "ORGANIZER"]),
    );
    const judgeIds = new Set(
      demo.members.filter((m) => m.role === "JUDGE").map((m) => m.id),
    );
    for (const conflict of demo.conflicts) {
      expect(judgeIds.has(conflict.judgeId)).toBe(true);
      expect(
        demo.assignments.some(
          (a) => a.judgeId === conflict.judgeId && a.teamId === conflict.teamId,
        ),
      ).toBe(false);
    }
  });

  it("gives the developer the organizer, judge, and team roles, and everyone else a placeholder ID", async () => {
    await seed();
    const demo = await loadDemo();

    const mine = demo.members.filter((m) => m.userId === DEVELOPER);
    expect(mine.map((m) => m.role).sort()).toEqual([
      "JUDGE",
      "ORGANIZER",
      "TEAM",
    ]);
    const others = demo.members.filter((m) => m.userId !== DEVELOPER);
    expect(others.length).toBeGreaterThan(0);
    for (const member of others) {
      expect(member.userId).toMatch(/^user_demo_/);
    }

    const myJudge = mine.find((m) => m.role === "JUDGE");
    const myTeam = mine.find((m) => m.role === "TEAM");
    assert(myJudge !== undefined && myTeam !== undefined);
    const myAssignments = demo.assignments.filter(
      (a) => a.judgeId === myJudge.id,
    );
    expect(myAssignments.some((a) => a.submittedAt !== null)).toBe(true);
    expect(myAssignments.some((a) => a.submittedAt === null)).toBe(true);
    expect(myAssignments.some((a) => a.teamId === myTeam.teamId)).toBe(false);

    signInAs(DEVELOPER);
    expect(await listMyEvents()).toEqual([
      {
        id: DEMO_EVENT_ID,
        name: demo.name,
        status: "JUDGING",
        roles: ["ORGANIZER", "JUDGE", "TEAM"],
        canManage: true,
      },
    ]);
    // The fixed ID passes requireEventRole's cuid check.
    await expect(getManageEvent(DEMO_EVENT_ID)).resolves.toMatchObject({
      id: DEMO_EVENT_ID,
      status: "JUDGING",
    });
  });

  it("doesn't duplicate anything when it runs twice", async () => {
    await seed();
    const once = await countRows();
    expect(once.events).toBe(1);
    expect(once.assignments).toBeGreaterThan(0);

    await seed();
    expect(await countRows()).toEqual(once);
  });

  it("resets the demo event when it runs again", async () => {
    await seed();
    const first = await loadDemo();
    await testDb.event.update({
      where: { id: DEMO_EVENT_ID },
      data: { status: "CLOSED" },
    });
    await testDb.team.delete({ where: { id: first.teams[0].id } });

    await seed();
    const again = await loadDemo();
    expect(again.status).toBe("JUDGING");
    expect(again.teams).toHaveLength(first.teams.length);
    expect(again.assignments).toHaveLength(first.assignments.length);
  });

  it("never touches another event, even one the developer belongs to", async () => {
    const other = await createEvent(testDb, {
      name: "Someone else's hackathon",
      status: "JUDGING",
    });
    await createMember(testDb, {
      eventId: other.id,
      role: "ORGANIZER",
      userId: DEVELOPER,
    });
    const judge = await createMember(testDb, {
      eventId: other.id,
      role: "JUDGE",
    });
    const team = await createTeam(testDb, { eventId: other.id });
    const conflictedTeam = await createTeam(testDb, { eventId: other.id });
    await createMember(testDb, {
      eventId: other.id,
      role: "TEAM",
      teamId: team.id,
    });
    const assignment = await createAssignment(testDb, {
      eventId: other.id,
      judgeId: judge.id,
      teamId: team.id,
      comment: "Strong demo",
      submittedAt: new Date("2026-12-01T12:00:00Z"),
    });
    await testDb.score.create({
      data: {
        assignmentId: assignment.id,
        criterionId: other.criteria[0].id,
        value: 7,
      },
    });
    await createConflict(testDb, {
      eventId: other.id,
      judgeId: judge.id,
      teamId: conflictedTeam.id,
    });
    await testDb.invite.create({
      data: {
        eventId: other.id,
        role: "JUDGE",
        tokenHash: "hash-of-another-event's-invite",
        expiresAt: new Date("2026-12-31T00:00:00Z"),
      },
    });
    const snapshot = () =>
      testDb.event.findUnique({
        where: { id: other.id },
        include: {
          criteria: { orderBy: { id: "asc" } },
          members: { orderBy: { id: "asc" } },
          teams: { orderBy: { id: "asc" } },
          invites: { orderBy: { id: "asc" } },
          conflicts: { orderBy: { id: "asc" } },
          assignments: {
            orderBy: { id: "asc" },
            include: { scores: { orderBy: { id: "asc" } } },
          },
        },
      });
    const before = await snapshot();

    await seed();
    await seed();

    expect(await snapshot()).toEqual(before);
    await loadDemo();
    expect(await testDb.event.count()).toBe(2);
  });
});
