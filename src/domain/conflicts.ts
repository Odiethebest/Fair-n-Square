import type { EventStatus } from "./rubric";

/** Who declared a conflict: the judge themselves or an organizer. */
export type ConflictSource = "JUDGE" | "ORGANIZER";

export type ConflictErrorCode = "conflict_after_submission";

export type ConflictError = {
  code: ConflictErrorCode;
  path: (string | number)[];
};

/** What the database holds for one judge–team pair before a declaration. */
export type ConflictDeclarationInput = {
  /** A conflict for this pair already exists, from either source. */
  alreadyDeclared: boolean;
  /** The pair's assignment, or null if the judge isn't assigned the team. */
  assignment: { submitted: boolean } | null;
};

/** The writes a declaration needs, all in one transaction. */
export type ConflictDeclarationPlan = {
  createConflict: boolean;
  removeAssignment: boolean;
};

export type ConflictDeclarationResult =
  | { ok: true; value: ConflictDeclarationPlan }
  | { ok: false; errors: ConflictError[] };

/**
 * Conflicts can be declared and removed while the event is DRAFT or JUDGING,
 * the statuses in which judges can be assigned (decided 2026-12-07, #45).
 * Every conflict write must check this.
 */
export function canEditConflicts(status: EventStatus): boolean {
  return status === "DRAFT" || status === "JUDGING";
}

/**
 * What declaring a conflict for one judge–team pair does (#45, Q3):
 * - already declared, by either source: nothing, so there is never a
 *   duplicate and the first source stays;
 * - the judge's assignment to the team is submitted: refused, so no
 *   submitted score is ever deleted;
 * - it isn't submitted: the conflict is created and the assignment removed
 *   in the same transaction (it has no scores), and a re-run of the
 *   assignment fills the gap;
 * - no assignment: the conflict is created.
 */
export function planConflictDeclaration(
  input: ConflictDeclarationInput,
): ConflictDeclarationResult {
  if (input.alreadyDeclared) {
    return {
      ok: true,
      value: { createConflict: false, removeAssignment: false },
    };
  }
  if (input.assignment?.submitted) {
    return {
      ok: false,
      errors: [{ code: "conflict_after_submission", path: [] }],
    };
  }
  return {
    ok: true,
    value: {
      createConflict: true,
      removeAssignment: input.assignment !== null,
    },
  };
}
