import type {
  TeamDetailsErrorCode,
  TeamDetailsInput,
} from "@/domain/team-details";

export type UpdateTeamDetailsErrorCode =
  TeamDetailsErrorCode | "invalid_request" | "details_locked";

export type UpdateTeamDetailsError = {
  code: UpdateTeamDetailsErrorCode;
  path: (string | number)[];
};

/** The form's fields exactly as submitted, so a failed save keeps them. */
export type EnteredTeamDetails = TeamDetailsInput;

/** What the save action returns to the team details form. */
export type UpdateTeamDetailsState = {
  errors: UpdateTeamDetailsError[];
  entered?: EnteredTeamDetails;
  saved?: true;
};

export type ParseTeamDetailsFormResult =
  | { ok: true; value: TeamDetailsInput; entered: EnteredTeamDetails }
  | { ok: false; error: "invalid_request" };

// RED stub (#47): replaced in the GREEN commit.
export function parseTeamDetailsForm(
  formData: FormData,
): ParseTeamDetailsFormResult {
  void formData;
  return { ok: false, error: "invalid_request" };
}
