import type { EventStatus } from "./rubric";

/** Limits on a team's own details, counted after trimming. */
export const MAX_DESCRIPTION_LENGTH = 2_000;
export const MAX_TABLE_NUMBER_LENGTH = 20;
export const MAX_DEMO_URL_LENGTH = 2_048;

export type TeamDetailsInput = {
  description: string;
  tableNumber: string;
  demoUrl: string;
};

export type TeamDetailsErrorCode =
  | "description_too_long"
  | "table_number_too_long"
  | "demo_url_too_long"
  | "demo_url_invalid"
  | "demo_url_not_http"
  | "demo_url_has_credentials";

export type TeamDetailsError = {
  code: TeamDetailsErrorCode;
  path: (string | number)[];
};

/** What gets stored: trimmed, with a blank field as null. */
export type TeamDetails = {
  description: string | null;
  tableNumber: string | null;
  demoUrl: string | null;
};

export type TeamDetailsResult =
  { ok: true; value: TeamDetails } | { ok: false; errors: TeamDetailsError[] };

// RED stub (#47): replaced in the GREEN commit.
export function canEditTeamDetails(status: EventStatus): boolean {
  void status;
  return false;
}

// RED stub (#47): replaced in the GREEN commit.
export function validateTeamDetails(
  input: TeamDetailsInput,
): TeamDetailsResult {
  void input;
  return { ok: false, errors: [] };
}
