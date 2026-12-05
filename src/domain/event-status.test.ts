import { describe, expect, it } from "vitest";
import {
  EVENT_STATUSES,
  isRubricEditable,
  nextStatuses,
  transitionStatus,
} from "@/domain/event-status";
import type { EventStatus } from "@/domain/rubric";

/** The only moves CLAUDE.md allows: DRAFT → JUDGING → CLOSED → RELEASED, plus CLOSED → JUDGING. */
const ALLOWED: [EventStatus, EventStatus][] = [
  ["DRAFT", "JUDGING"],
  ["JUDGING", "CLOSED"],
  ["CLOSED", "JUDGING"],
  ["CLOSED", "RELEASED"],
];

/** The other 12 of the 16 pairs, written out so the test doesn't share logic with the code. */
const REJECTED: [EventStatus, EventStatus][] = [
  ["DRAFT", "DRAFT"],
  ["DRAFT", "CLOSED"],
  ["DRAFT", "RELEASED"],
  ["JUDGING", "DRAFT"],
  ["JUDGING", "JUDGING"],
  ["JUDGING", "RELEASED"],
  ["CLOSED", "DRAFT"],
  ["CLOSED", "CLOSED"],
  ["RELEASED", "DRAFT"],
  ["RELEASED", "JUDGING"],
  ["RELEASED", "CLOSED"],
  ["RELEASED", "RELEASED"],
];

describe("transitionStatus (AC1)", () => {
  it("covers all 16 pairs between the two tables", () => {
    const covered = new Set(
      [...ALLOWED, ...REJECTED].map(([from, to]) => `${from}->${to}`),
    );
    expect(covered.size).toBe(EVENT_STATUSES.length ** 2);
  });

  it.each(ALLOWED)("allows %s → %s", (from, to) => {
    expect(transitionStatus(from, to)).toEqual({ ok: true, value: to });
  });

  it.each(REJECTED)("rejects %s → %s", (from, to) => {
    expect(transitionStatus(from, to)).toEqual({
      ok: false,
      errors: [{ code: "transition_not_allowed", path: ["status"] }],
    });
  });
});

describe("nextStatuses (AC1)", () => {
  it.each<[EventStatus, EventStatus[]]>([
    ["DRAFT", ["JUDGING"]],
    ["JUDGING", ["CLOSED"]],
    ["CLOSED", ["JUDGING", "RELEASED"]],
    ["RELEASED", []],
  ])("from %s offers %j", (from, expected) => {
    expect(nextStatuses(from)).toEqual(expected);
  });

  it("agrees with transitionStatus on every pair", () => {
    for (const from of EVENT_STATUSES) {
      for (const to of EVENT_STATUSES) {
        expect(nextStatuses(from).includes(to)).toBe(
          transitionStatus(from, to).ok,
        );
      }
    }
  });
});

describe("isRubricEditable (AC3)", () => {
  it("allows rubric changes in DRAFT", () => {
    expect(isRubricEditable("DRAFT")).toBe(true);
  });

  it.each<EventStatus>(["JUDGING", "CLOSED", "RELEASED"])(
    "locks the rubric in %s",
    (status) => {
      expect(isRubricEditable(status)).toBe(false);
    },
  );
});
