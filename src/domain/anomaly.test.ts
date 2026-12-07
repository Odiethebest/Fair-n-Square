import { readFileSync } from "node:fs";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  detectAnomalies,
  FLAT_MIN_SUBMISSIONS,
  OUTLIER_MIN_OTHER_JUDGES,
  OUTLIER_SCALE_FRACTION,
} from "@/domain/anomaly";
import type { Assignment } from "@/domain/scoring";

const SCALE_0_10 = { scaleMin: 0, scaleMax: 10 };
const SCALE_1_10 = { scaleMin: 1, scaleMax: 10 };

function a(
  judgeId: string,
  teamId: string,
  weightedScore: number | null,
): Assignment {
  return { judgeId, teamId, weightedScore };
}

describe("thresholds", () => {
  it("are the documented values", () => {
    expect(FLAT_MIN_SUBMISSIONS).toBe(3);
    expect(OUTLIER_MIN_OTHER_JUDGES).toBe(2);
    expect(OUTLIER_SCALE_FRACTION).toBe(0.3);
  });
});

describe("detectAnomalies", () => {
  it("flags nothing when there are no assignments", () => {
    expect(detectAnomalies([], SCALE_0_10)).toEqual({
      missing: [],
      flat: [],
      outliers: [],
    });
  });

  describe("missing", () => {
    it("lists every unsubmitted assignment, in input order", () => {
      const result = detectAnomalies(
        [
          a("j1", "t1", null),
          a("j1", "t2", 5),
          a("j2", "t1", null),
          a("j2", "t2", 0),
        ],
        SCALE_0_10,
      );
      expect(result.missing).toEqual([
        { judgeId: "j1", teamId: "t1" },
        { judgeId: "j2", teamId: "t1" },
      ]);
    });

    it("doesn't list a submitted score of 0", () => {
      expect(detectAnomalies([a("j1", "t1", 0)], SCALE_0_10).missing).toEqual(
        [],
      );
    });
  });

  describe("flat", () => {
    it("flags a judge whose 3 submissions all have the same weighted score", () => {
      const result = detectAnomalies(
        [a("j1", "t1", 7), a("j1", "t2", 7), a("j1", "t3", 7)],
        SCALE_0_10,
      );
      expect(result.flat).toEqual([{ judgeId: "j1", weightedScore: 7 }]);
    });

    it("doesn't flag a judge with only 2 equal submissions", () => {
      const result = detectAnomalies(
        [a("j1", "t1", 7), a("j1", "t2", 7)],
        SCALE_0_10,
      );
      expect(result.flat).toEqual([]);
    });

    it("doesn't count unsubmitted assignments toward the 3", () => {
      const result = detectAnomalies(
        [a("j1", "t1", 7), a("j1", "t2", 7), a("j1", "t3", null)],
        SCALE_0_10,
      );
      expect(result.flat).toEqual([]);
    });

    it("treats scores within 1e-9 as the same, ranking's tolerance", () => {
      const result = detectAnomalies(
        [
          a("j1", "t1", 6.1),
          a("j1", "t2", 0.61 * 10),
          a("j1", "t3", 6.1 + 5e-10),
        ],
        SCALE_0_10,
      );
      expect(result.flat).toEqual([{ judgeId: "j1", weightedScore: 6.1 }]);
    });

    it("doesn't flag a judge when one submission differs by more than the tolerance", () => {
      const result = detectAnomalies(
        [a("j1", "t1", 7), a("j1", "t2", 7), a("j1", "t3", 7.001)],
        SCALE_0_10,
      );
      expect(result.flat).toEqual([]);
    });

    it("judges flatness per judge, listing flagged judges in first-appearance order", () => {
      const result = detectAnomalies(
        [
          a("j2", "t1", 4),
          a("j1", "t1", 7),
          a("j2", "t2", 4),
          a("j1", "t2", 7),
          a("j3", "t1", 4),
          a("j2", "t3", 4),
          a("j1", "t3", 7),
          a("j3", "t2", 4),
        ],
        SCALE_0_10,
      );
      expect(result.flat).toEqual([
        { judgeId: "j2", weightedScore: 4 },
        { judgeId: "j1", weightedScore: 7 },
      ]);
    });
  });

  describe("outlier", () => {
    it("flags a score 30% or more of the scale range above the other judges' mean", () => {
      const result = detectAnomalies(
        [a("j1", "t1", 9), a("j2", "t1", 5), a("j3", "t1", 5)],
        SCALE_0_10,
      );
      expect(result.outliers).toEqual([
        { judgeId: "j1", teamId: "t1", weightedScore: 9, othersMean: 5 },
      ]);
    });

    it("flags a score 30% or more below", () => {
      const result = detectAnomalies(
        [a("j1", "t1", 4), a("j2", "t1", 8), a("j3", "t1", 8)],
        SCALE_0_10,
      );
      expect(result.outliers).toEqual([
        { judgeId: "j1", teamId: "t1", weightedScore: 4, othersMean: 8 },
      ]);
    });

    it("flags a difference of exactly 30% of the range", () => {
      const result = detectAnomalies(
        [a("j1", "t1", 8), a("j2", "t1", 5), a("j3", "t1", 5)],
        SCALE_0_10,
      );
      expect(result.outliers).toEqual([
        { judgeId: "j1", teamId: "t1", weightedScore: 8, othersMean: 5 },
      ]);
    });

    it("flags exactly 30% even when floating point lands just under it", () => {
      // 0.7 - 0.4 is 0.29999999999999993 in floating point, below 0.3 * 1.
      const result = detectAnomalies(
        [a("j1", "t1", 0.7), a("j2", "t1", 0.4), a("j3", "t1", 0.4)],
        { scaleMin: 0, scaleMax: 1 },
      );
      expect(result.outliers).toEqual([
        { judgeId: "j1", teamId: "t1", weightedScore: 0.7, othersMean: 0.4 },
      ]);
    });

    it("uses the range from scaleMin, not from 0", () => {
      // Scale 1–10: the range is 9, so the threshold is 2.7, not 3.
      const result = detectAnomalies(
        [a("j1", "t1", 7.8), a("j2", "t1", 5), a("j3", "t1", 5)],
        SCALE_1_10,
      );
      expect(result.outliers).toEqual([
        { judgeId: "j1", teamId: "t1", weightedScore: 7.8, othersMean: 5 },
      ]);
    });

    it("flags exactly 30% of a 1–10 range (2.7) reached through a floating-point mean", () => {
      // The others' mean is 4.7, so the difference is exactly 2.7 = 0.3 × 9.
      // In floating point (4.6 + 4.8) / 2 is 4.699999999999999, and the
      // difference lands below 0.3 * 9, so an exact comparison would miss it.
      // j2 (1.2 from 3.4) and j3 (1.5 from 3.3) are not outliers.
      expect(
        Math.abs(2 - (4.6 + 4.8) / 2) >=
          OUTLIER_SCALE_FRACTION * (SCALE_1_10.scaleMax - SCALE_1_10.scaleMin),
      ).toBe(false);
      const result = detectAnomalies(
        [a("j1", "t1", 2), a("j2", "t1", 4.6), a("j3", "t1", 4.8)],
        SCALE_1_10,
      );
      expect(result.outliers).toEqual([
        {
          judgeId: "j1",
          teamId: "t1",
          weightedScore: 2,
          othersMean: expect.closeTo(4.7, 9),
        },
      ]);
    });

    it("doesn't flag a difference just under 30%", () => {
      const result = detectAnomalies(
        [a("j1", "t1", 7.99), a("j2", "t1", 5), a("j3", "t1", 5)],
        SCALE_0_10,
      );
      expect(result.outliers).toEqual([]);
    });

    it("never flags a score with only 1 other judge on the team", () => {
      const result = detectAnomalies(
        [a("j1", "t1", 10), a("j2", "t1", 0)],
        SCALE_0_10,
      );
      expect(result.outliers).toEqual([]);
    });

    it("ignores other judges' unsubmitted assignments when counting and averaging", () => {
      const result = detectAnomalies(
        [
          a("j1", "t1", 10),
          a("j2", "t1", 0),
          a("j3", "t1", null),
          a("j4", "t1", null),
        ],
        SCALE_0_10,
      );
      expect(result.outliers).toEqual([]);
    });

    it("compares only with judges on the same team", () => {
      const result = detectAnomalies(
        [
          a("j1", "t1", 9),
          a("j2", "t2", 1),
          a("j3", "t2", 1),
          a("j2", "t1", 8),
          a("j3", "t1", 8),
        ],
        SCALE_0_10,
      );
      expect(result.outliers).toEqual([]);
    });

    it("lists every outlier in input order, each against its own others' mean", () => {
      // t1: 2, 8, 10. Against the others' mean: j1 2 vs 9 (flagged), j2 8 vs
      // 6 (not), j3 10 vs 5 (flagged).
      const result = detectAnomalies(
        [a("j1", "t1", 2), a("j2", "t1", 8), a("j3", "t1", 10)],
        SCALE_0_10,
      );
      expect(result.outliers).toEqual([
        { judgeId: "j1", teamId: "t1", weightedScore: 2, othersMean: 9 },
        { judgeId: "j3", teamId: "t1", weightedScore: 10, othersMean: 5 },
      ]);
    });

    it("never flags an unsubmitted assignment", () => {
      const result = detectAnomalies(
        [a("j1", "t1", null), a("j2", "t1", 0), a("j3", "t1", 0)],
        SCALE_0_10,
      );
      expect(result.outliers).toEqual([]);
    });
  });

  describe("properties", () => {
    const score = fc.option(fc.integer({ min: 0, max: 10 }), { nil: null });

    it("flags no outlier on a team with fewer than 3 judges", () => {
      fc.assert(
        fc.property(
          fc.array(fc.array(score, { minLength: 1, maxLength: 2 }), {
            maxLength: 8,
          }),
          (teams) => {
            const assignments = teams.flatMap((scores, t) =>
              scores.map((s, j) => a(`j${j}`, `t${t}`, s)),
            );
            expect(detectAnomalies(assignments, SCALE_0_10).outliers).toEqual(
              [],
            );
          },
        ),
      );
    });

    it("gives the same flags when every score and the scale shift by the same amount", () => {
      const assignment = fc.record({
        judgeId: fc.constantFrom("j1", "j2", "j3", "j4"),
        teamId: fc.constantFrom("t1", "t2", "t3"),
        weightedScore: score,
      });
      fc.assert(
        fc.property(
          fc.uniqueArray(assignment, {
            maxLength: 12,
            selector: (x) => `${x.judgeId}/${x.teamId}`,
          }),
          fc.integer({ min: -5, max: 5 }),
          (assignments, shift) => {
            const ids = (flags: ReturnType<typeof detectAnomalies>) => ({
              missing: flags.missing,
              flat: flags.flat.map((f) => f.judgeId),
              outliers: flags.outliers.map((o) => `${o.judgeId}/${o.teamId}`),
            });
            const shifted = assignments.map((x) => ({
              ...x,
              weightedScore:
                x.weightedScore === null ? null : x.weightedScore + shift,
            }));
            expect(
              ids(
                detectAnomalies(shifted, {
                  scaleMin: SCALE_0_10.scaleMin + shift,
                  scaleMax: SCALE_0_10.scaleMax + shift,
                }),
              ),
            ).toEqual(ids(detectAnomalies(assignments, SCALE_0_10)));
          },
        ),
      );
    });
  });
});

describe("anomaly.ts imports", () => {
  it("imports nothing from Next.js, Prisma, Clerk, or src/server", () => {
    const source = readFileSync(
      new URL("./anomaly.ts", import.meta.url),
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
