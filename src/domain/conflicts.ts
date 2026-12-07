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

/** RED stub (#45): replaced in GREEN. */
export function canEditConflicts(status: EventStatus): boolean {
  void status;
  return false;
}

/** RED stub (#45): replaced in GREEN. */
export function planConflictDeclaration(
  input: ConflictDeclarationInput,
): ConflictDeclarationResult {
  void input;
  return {
    ok: true,
    value: { createConflict: false, removeAssignment: false },
  };
}
