import { describe, expect, it } from "vitest";
import { canEditConflicts, planConflictDeclaration } from "./conflicts";

describe("canEditConflicts", () => {
  it.each(["DRAFT", "JUDGING"] as const)(
    "allows declaring and removing conflicts while the event is %s",
    (status) => {
      expect(canEditConflicts(status)).toBe(true);
    },
  );

  it.each(["CLOSED", "RELEASED"] as const)(
    "locks conflicts once the event is %s",
    (status) => {
      expect(canEditConflicts(status)).toBe(false);
    },
  );
});

describe("planConflictDeclaration", () => {
  it("creates the conflict when the judge isn't assigned the team", () => {
    expect(
      planConflictDeclaration({ alreadyDeclared: false, assignment: null }),
    ).toEqual({
      ok: true,
      value: { createConflict: true, removeAssignment: false },
    });
  });

  it("creates the conflict and removes an unsubmitted assignment, so a re-run fills the gap", () => {
    expect(
      planConflictDeclaration({
        alreadyDeclared: false,
        assignment: { submitted: false },
      }),
    ).toEqual({
      ok: true,
      value: { createConflict: true, removeAssignment: true },
    });
  });

  it("refuses a conflict on a submitted assignment, so no submitted score is deleted", () => {
    expect(
      planConflictDeclaration({
        alreadyDeclared: false,
        assignment: { submitted: true },
      }),
    ).toEqual({
      ok: false,
      errors: [{ code: "conflict_after_submission", path: [] }],
    });
  });

  it.each([
    ["no assignment", null],
    ["an unsubmitted assignment", { submitted: false }],
    ["a submitted assignment", { submitted: true }],
  ])(
    "does nothing when the pair is already declared, with %s",
    (_label, assignment) => {
      expect(
        planConflictDeclaration({ alreadyDeclared: true, assignment }),
      ).toEqual({
        ok: true,
        value: { createConflict: false, removeAssignment: false },
      });
    },
  );
});
