import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  canEditSubmission,
  MAX_COMMENT_LENGTH,
  validateScoreSubmission,
  type ScoringRubric,
} from "@/domain/judging";
import type { EventStatus } from "@/domain/rubric";

const RUBRIC: ScoringRubric = {
  scaleMin: 1,
  scaleMax: 10,
  criteria: [{ id: "impact" }, { id: "execution" }, { id: "demo" }],
};

describe("canEditSubmission (locking)", () => {
  it("allows creating or changing a submission while the event is JUDGING", () => {
    expect(canEditSubmission("JUDGING")).toBe(true);
  });

  it.each<EventStatus>(["DRAFT", "CLOSED", "RELEASED"])(
    "locks submissions while the event is %s",
    (status) => {
      expect(canEditSubmission(status)).toBe(false);
    },
  );
});

describe("validateScoreSubmission", () => {
  it("accepts one integer per criterion and returns them in the rubric's order", () => {
    const result = validateScoreSubmission(RUBRIC, {
      scores: { demo: 3, impact: 7, execution: 10 },
      comment: "",
    });

    expect(result).toEqual({
      ok: true,
      value: {
        scores: [
          { criterionId: "impact", value: 7 },
          { criterionId: "execution", value: 10 },
          { criterionId: "demo", value: 3 },
        ],
        comment: null,
      },
    });
  });

  it("trims the comment, and treats a blank one as no comment", () => {
    const scores = { impact: 5, execution: 5, demo: 5 };

    const trimmed = validateScoreSubmission(RUBRIC, {
      scores,
      comment: "  Great demo.\n",
    });
    const blank = validateScoreSubmission(RUBRIC, {
      scores,
      comment: " \n\t ",
    });

    expect(trimmed.ok && trimmed.value.comment).toBe("Great demo.");
    expect(blank.ok && blank.value.comment).toBeNull();
  });

  it("accepts the lowest and highest scores of the scale", () => {
    const result = validateScoreSubmission(RUBRIC, {
      scores: { impact: 1, execution: 10, demo: 1 },
      comment: "",
    });

    expect(result.ok).toBe(true);
  });

  it("reports every criterion that is blank or not sent", () => {
    const result = validateScoreSubmission(RUBRIC, {
      scores: { impact: null, execution: 4 },
      comment: "",
    });

    expect(result).toEqual({
      ok: false,
      errors: [
        { code: "score_missing", path: ["scores", "impact"] },
        { code: "score_missing", path: ["scores", "demo"] },
      ],
    });
  });

  it("rejects a score that isn't a whole number", () => {
    const result = validateScoreSubmission(RUBRIC, {
      scores: { impact: 7.5, execution: Number.NaN, demo: 4 },
      comment: "",
    });

    expect(result).toEqual({
      ok: false,
      errors: [
        { code: "score_not_integer", path: ["scores", "impact"] },
        { code: "score_not_integer", path: ["scores", "execution"] },
      ],
    });
  });

  it("rejects a score below or above the event's scale", () => {
    const result = validateScoreSubmission(RUBRIC, {
      scores: { impact: 0, execution: 11, demo: 5 },
      comment: "",
    });

    expect(result).toEqual({
      ok: false,
      errors: [
        { code: "score_out_of_range", path: ["scores", "impact"] },
        { code: "score_out_of_range", path: ["scores", "execution"] },
      ],
    });
  });

  it("reads the scale from the rubric", () => {
    const zeroToFive: ScoringRubric = {
      scaleMin: 0,
      scaleMax: 5,
      criteria: [{ id: "impact" }],
    };

    expect(
      validateScoreSubmission(zeroToFive, {
        scores: { impact: 0 },
        comment: "",
      }).ok,
    ).toBe(true);
    expect(
      validateScoreSubmission(zeroToFive, {
        scores: { impact: 6 },
        comment: "",
      }),
    ).toEqual({
      ok: false,
      errors: [{ code: "score_out_of_range", path: ["scores", "impact"] }],
    });
  });

  it("ignores values for criteria that aren't in the rubric", () => {
    const result = validateScoreSubmission(RUBRIC, {
      scores: { impact: 2, execution: 2, demo: 2, "other-event": 99 },
      comment: "",
    });

    expect(result.ok && result.value.scores.map((s) => s.criterionId)).toEqual([
      "impact",
      "execution",
      "demo",
    ]);
  });

  it(`accepts a comment of ${MAX_COMMENT_LENGTH} characters and rejects a longer one`, () => {
    const scores = { impact: 5, execution: 5, demo: 5 };

    const atLimit = validateScoreSubmission(RUBRIC, {
      scores,
      comment: "a".repeat(MAX_COMMENT_LENGTH),
    });
    const overLimit = validateScoreSubmission(RUBRIC, {
      scores,
      comment: "a".repeat(MAX_COMMENT_LENGTH + 1),
    });

    expect(atLimit.ok).toBe(true);
    expect(overLimit).toEqual({
      ok: false,
      errors: [{ code: "comment_too_long", path: ["comment"] }],
    });
  });

  it("reports score and comment errors together", () => {
    const result = validateScoreSubmission(RUBRIC, {
      scores: { impact: 5, execution: 5 },
      comment: "a".repeat(MAX_COMMENT_LENGTH + 1),
    });

    expect(result).toEqual({
      ok: false,
      errors: [
        { code: "score_missing", path: ["scores", "demo"] },
        { code: "comment_too_long", path: ["comment"] },
      ],
    });
  });

  it("accepts any integer within the scale for every criterion (property)", () => {
    fc.assert(
      fc.property(
        fc
          .tuple(
            fc.integer({ min: 0, max: 99 }),
            fc.integer({ min: 1, max: 100 }),
          )
          .filter(([min, max]) => min < max),
        fc.array(fc.double({ min: 0, max: 1, noNaN: true }), {
          minLength: 1,
          maxLength: 10,
        }),
        ([scaleMin, scaleMax], fractions) => {
          const criteria = fractions.map((_, i) => ({ id: `c${i}` }));
          const scores = Object.fromEntries(
            fractions.map((f, i) => [
              `c${i}`,
              scaleMin + Math.round(f * (scaleMax - scaleMin)),
            ]),
          );

          const result = validateScoreSubmission(
            { scaleMin, scaleMax, criteria },
            { scores, comment: "" },
          );

          expect(result.ok).toBe(true);
          expect(result.ok && result.value.scores).toHaveLength(
            criteria.length,
          );
        },
      ),
    );
  });
});
