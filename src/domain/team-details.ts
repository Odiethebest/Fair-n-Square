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

/**
 * Locking: a team can change its details while the event is DRAFT or
 * JUDGING, and they freeze from CLOSED, because judges score against what
 * they see. Every write of a team's details must check this.
 */
export function canEditTeamDetails(status: EventStatus): boolean {
  return status === "DRAFT" || status === "JUDGING";
}

/**
 * Checks a team's details: each field trimmed and within its limit, a blank
 * field stored as null, and a demo URL that is an absolute http(s) URL with
 * no user name or password, stored normalized. Reports every failure, in
 * field order. The URL is only parsed here, never fetched.
 */
export function validateTeamDetails(
  input: TeamDetailsInput,
): TeamDetailsResult {
  const errors: TeamDetailsError[] = [];

  const description = input.description.trim();
  if (description.length > MAX_DESCRIPTION_LENGTH) {
    errors.push({ code: "description_too_long", path: ["description"] });
  }

  const tableNumber = input.tableNumber.trim();
  if (tableNumber.length > MAX_TABLE_NUMBER_LENGTH) {
    errors.push({ code: "table_number_too_long", path: ["tableNumber"] });
  }

  const demoUrl = checkDemoUrl(input.demoUrl.trim());
  if (!demoUrl.ok) {
    errors.push({ code: demoUrl.code, path: ["demoUrl"] });
  }

  if (errors.length > 0 || !demoUrl.ok) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    value: {
      description: description.length > 0 ? description : null,
      tableNumber: tableNumber.length > 0 ? tableNumber : null,
      demoUrl: demoUrl.value,
    },
  };
}

type DemoUrlCheck =
  | { ok: true; value: string | null }
  | { ok: false; code: TeamDetailsErrorCode };

/** The length limit applies to the trimmed text, before normalizing. */
function checkDemoUrl(trimmed: string): DemoUrlCheck {
  if (trimmed.length === 0) {
    return { ok: true, value: null };
  }
  if (trimmed.length > MAX_DEMO_URL_LENGTH) {
    return { ok: false, code: "demo_url_too_long" };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, code: "demo_url_invalid" };
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, code: "demo_url_not_http" };
  }
  if (parsed.username !== "" || parsed.password !== "") {
    return { ok: false, code: "demo_url_has_credentials" };
  }
  return { ok: true, value: parsed.href };
}
