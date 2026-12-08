import { readFileSync } from "node:fs";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildProgressBoard, type ProgressBoardInput } from "@/domain/progress";
import type { ScoredAssignment } from "@/domain/scoring";

const SCALE_1_10 = { scaleMin: 1, scaleMax: 10 };
/** Weighted score = 0.6 × impact + 0.4 × execution. */
const CRITERIA = [
  { id: "impact", weight: 60 },
  { id: "execution", weight: 40 },
];

/** An assignment; `scores` null means not submitted. */
function a(
  judgeId: string,
  teamId: string,
  scores: readonly [number, number] | null,
): ScoredAssignment {
  return {
    judgeId,
    teamId,
    submitted: scores !== null,
    scores:
      scores === null
        ? []
        : [
            { criterionId: "impact", value: scores[0] },
            { criterionId: "execution", value: scores[1] },
          ],
  };
}

const TEAMS = [
  { id: "t-alpha", name: "Alpha" },
  { id: "t-bravo", name: "Bravo" },
  { id: "t-charlie", name: "Charlie" },
  { id: "t-delta", name: "Delta" },
];
/** In the order they joined: j-one is Judge 1. The IDs don't sort that way. */
const JUDGES = [{ id: "j-one" }, { id: "j-two" }, { id: "j-three" }];

function input(
  assignments: ReadonlyArray<ScoredAssignment>,
  overrides: Partial<ProgressBoardInput> = {},
): ProgressBoardInput {
  return {
    teams: TEAMS,
    judges: JUDGES,
    criteria: CRITERIA,
    assignments,
    scale: SCALE_1_10,
    ...overrides,
  };
}

/**
 * - Alpha: Judge 1 gives 9, Judges 2 and 3 give 5 → Judge 1 is an outlier
 *   (4 from the others' mean of 5, threshold 2.7); Judges 2 and 3 are 2 from
 *   (9 + 5) / 2 = 7, so they aren't.
 * - Bravo: Judge 2 gives 5; Judge 1 hasn't submitted.
 * - Charlie: Judge 2 gives 5; Judges 3 and 1 haven't submitted (listed in
 *   that order, so the missing numbers must be sorted).
 * - Delta: no assignments.
 * Judge 2 has three submissions, all 5 → flat. Given out of order.
 */
const SCENARIO = [
  a("j-two", "t-charlie", [5, 5]),
  a("j-three", "t-charlie", null),
  a("j-one", "t-alpha", [9, 9]),
  a("j-two", "t-alpha", [5, 5]),
  a("j-one", "t-bravo", null),
  a("j-three", "t-alpha", [5, 5]),
  a("j-two", "t-bravo", [5, 5]),
  a("j-one", "t-charlie", null),
];

describe("buildProgressBoard", () => {
  it("lists every team, in the given order, with submitted versus assigned judges, missing judges by number, and outliers", () => {
    const board = buildProgressBoard(input(SCENARIO));

    expect(board.teams).toEqual([
      {
        teamId: "t-alpha",
        name: "Alpha",
        submitted: 3,
        assigned: 3,
        missingJudges: [],
        outliers: [
          {
            judge: 1,
            weightedScore: expect.closeTo(9, 9),
            othersMean: expect.closeTo(5, 9),
          },
        ],
      },
      {
        teamId: "t-bravo",
        name: "Bravo",
        submitted: 1,
        assigned: 2,
        missingJudges: [1],
        outliers: [],
      },
      {
        teamId: "t-charlie",
        name: "Charlie",
        submitted: 1,
        assigned: 3,
        missingJudges: [1, 3],
        outliers: [],
      },
      {
        teamId: "t-delta",
        name: "Delta",
        submitted: 0,
        assigned: 0,
        missingJudges: [],
        outliers: [],
      },
    ]);
  });

  it("lists every judge by number, in the order they joined, with submitted versus assigned teams and the flat flag", () => {
    const board = buildProgressBoard(input(SCENARIO));

    expect(board.judges).toEqual([
      { number: 1, submitted: 1, assigned: 3, flat: null },
      { number: 2, submitted: 3, assigned: 3, flat: { weightedScore: 5 } },
      { number: 3, submitted: 1, assigned: 2, flat: null },
    ]);
  });

  it("numbers judges by the given order, not by their IDs", () => {
    const board = buildProgressBoard(
      input(SCENARIO, {
        judges: [{ id: "j-three" }, { id: "j-one" }, { id: "j-two" }],
      }),
    );

    // j-one is now Judge 2, j-three Judge 1.
    expect(board.teams[0]?.outliers.map((o) => o.judge)).toEqual([2]);
    expect(board.teams[2]?.missingJudges).toEqual([1, 2]);
    expect(board.judges.map((j) => [j.number, j.assigned])).toEqual([
      [1, 2],
      [2, 3],
      [3, 3],
    ]);
  });

  it("shows every team and judge at 0 of 0 with no flags when there are no assignments", () => {
    const board = buildProgressBoard(input([]));

    expect(board).toEqual({
      teams: TEAMS.map((t) => ({
        teamId: t.id,
        name: t.name,
        submitted: 0,
        assigned: 0,
        missingJudges: [],
        outliers: [],
      })),
      judges: [
        { number: 1, submitted: 0, assigned: 0, flat: null },
        { number: 2, submitted: 0, assigned: 0, flat: null },
        { number: 3, submitted: 0, assigned: 0, flat: null },
      ],
    });
  });

  it("ignores the scores of unsubmitted assignments", () => {
    // Judge 3's draft 1/1 on Alpha would make it an outlier if it counted.
    const draft: ScoredAssignment = {
      ...a("j-three", "t-alpha", [1, 1]),
      submitted: false,
    };
    const board = buildProgressBoard(
      input([
        a("j-one", "t-alpha", [6, 6]),
        a("j-two", "t-alpha", [6, 6]),
        draft,
      ]),
    );

    expect(board.teams[0]).toMatchObject({
      submitted: 2,
      assigned: 3,
      missingJudges: [3],
      outliers: [],
    });
  });

  it("ignores scores for criteria not in the rubric", () => {
    // Counted, the stray 10 would lift Judge 1 to 9 against the others' 5.
    const stray: ScoredAssignment = {
      ...a("j-one", "t-alpha", [5, 5]),
      scores: [
        { criterionId: "impact", value: 5 },
        { criterionId: "execution", value: 5 },
        { criterionId: "deleted", value: 10 },
      ],
    };
    const board = buildProgressBoard(
      input([
        stray,
        a("j-two", "t-alpha", [5, 5]),
        a("j-three", "t-alpha", [5, 5]),
      ]),
    );

    expect(board.teams[0]?.outliers).toEqual([]);
  });

  it("lists a team's outliers by judge number", () => {
    // 9, 1, 1: Judge 1 is 8 from 1; Judges 2 and 3 are 4 from (9 + 1) / 2.
    const board = buildProgressBoard(
      input([
        a("j-three", "t-alpha", [1, 1]),
        a("j-one", "t-alpha", [9, 9]),
        a("j-two", "t-alpha", [1, 1]),
      ]),
    );

    expect(board.teams[0]?.outliers).toEqual([
      { judge: 1, weightedScore: 9, othersMean: 1 },
      { judge: 2, weightedScore: 1, othersMean: 5 },
      { judge: 3, weightedScore: 1, othersMean: 5 },
    ]);
  });

  it("uses the event's scale for outliers", () => {
    // 9 against 5 is 4: an outlier on 1–10 (threshold 2.7), not on 1–100 (29.7).
    const assignments = [
      a("j-one", "t-alpha", [9, 9]),
      a("j-two", "t-alpha", [5, 5]),
      a("j-three", "t-alpha", [5, 5]),
    ];

    expect(buildProgressBoard(input(assignments)).teams[0]?.outliers).toEqual([
      { judge: 1, weightedScore: 9, othersMean: 5 },
    ]);
    expect(
      buildProgressBoard(
        input(assignments, { scale: { scaleMin: 1, scaleMax: 100 } }),
      ).teams[0]?.outliers,
    ).toEqual([]);
  });

  it("skips an assignment whose judge isn't a JUDGE member, in counts and flags", () => {
    const board = buildProgressBoard(
      input([
        a("not-a-judge", "t-alpha", [1, 1]),
        a("not-a-judge", "t-bravo", null),
        a("j-one", "t-alpha", [5, 5]),
        a("j-two", "t-alpha", [5, 5]),
      ]),
    );

    expect(board.teams[0]).toMatchObject({
      submitted: 2,
      assigned: 2,
      outliers: [],
    });
    expect(board.teams[1]).toMatchObject({
      submitted: 0,
      assigned: 0,
      missingJudges: [],
    });
    expect(board.judges).toHaveLength(3);
  });

  it("counts every assignment of a known judge once per team and once per judge (property)", () => {
    const judgeIds = JUDGES.map((j) => j.id);
    const teamIds = TEAMS.map((t) => t.id);
    const pairs = fc.uniqueArray(
      fc.record({
        judgeId: fc.constantFrom(...judgeIds),
        teamId: fc.constantFrom(...teamIds),
        scores: fc.option(
          fc.tuple(
            fc.integer({ min: 1, max: 10 }),
            fc.integer({ min: 1, max: 10 }),
          ),
        ),
      }),
      { selector: (p) => `${p.judgeId}|${p.teamId}` },
    );

    fc.assert(
      fc.property(pairs, (raw) => {
        const assignments = raw.map((p) => a(p.judgeId, p.teamId, p.scores));
        const board = buildProgressBoard(input(assignments));
        const submitted = assignments.filter((x) => x.submitted).length;
        const sum = (rows: { submitted: number; assigned: number }[]) => ({
          submitted: rows.reduce((s, r) => s + r.submitted, 0),
          assigned: rows.reduce((s, r) => s + r.assigned, 0),
        });

        expect(sum(board.teams)).toEqual({
          submitted,
          assigned: assignments.length,
        });
        expect(sum(board.judges)).toEqual({
          submitted,
          assigned: assignments.length,
        });
        const missing = board.teams.reduce(
          (s, t) => s + t.missingJudges.length,
          0,
        );
        expect(missing).toBe(assignments.length - submitted);
      }),
    );
  });
});

describe("progress.ts imports", () => {
  it("imports nothing from Next.js, Prisma, Clerk, or src/server", () => {
    const source = readFileSync(
      new URL("./progress.ts", import.meta.url),
      "utf8",
    );
    const imports = [...source.matchAll(/from\s+["']([^"']+)["']/g)].map(
      (m) => m[1],
    );
    for (const path of imports) {
      expect(path).not.toMatch(
        /^(next|@prisma|@clerk)(\/|$)|^@\/(generated|server)(\/|$)/,
      );
    }
  });
});
