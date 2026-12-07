import { z } from "zod";
import {
  MAX_DEMO_URL_LENGTH,
  MAX_DESCRIPTION_LENGTH,
  MAX_TABLE_NUMBER_LENGTH,
  type TeamDetailsErrorCode,
  type TeamDetailsInput,
} from "@/domain/team-details";

/**
 * Payload sanity caps at twice the domain's limits, so a value that's a
 * little too long (or a description of CRLF line breaks) reaches the domain
 * and gets its specific code instead of invalid_request.
 */
const teamDetailsFormSchema = z.object({
  description: z.string().max(2 * MAX_DESCRIPTION_LENGTH),
  tableNumber: z.string().max(2 * MAX_TABLE_NUMBER_LENGTH),
  demoUrl: z.string().max(2 * MAX_DEMO_URL_LENGTH),
});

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

/**
 * Reads the team details form. Only the shape and size caps are checked
 * here; the limits and the demo URL are src/domain/team-details.ts's call.
 * Only these three fields are read: the team comes from the caller's
 * membership and the name is the organizer's, so a teamId or name sent by
 * the client is ignored. The event ID is left to requireEventRole.
 */
export function parseTeamDetailsForm(
  formData: FormData,
): ParseTeamDetailsFormResult {
  const parsed = teamDetailsFormSchema.safeParse({
    description: formData.get("description") ?? "",
    tableNumber: formData.get("tableNumber") ?? "",
    demoUrl: formData.get("demoUrl") ?? "",
  });
  if (!parsed.success) {
    return { ok: false, error: "invalid_request" };
  }

  // Browsers send a textarea's line breaks as CRLF, but its maxLength counts
  // each as one character; store LF so both agree with the domain's limit.
  const value: TeamDetailsInput = {
    description: parsed.data.description.replace(/\r\n?/g, "\n"),
    tableNumber: parsed.data.tableNumber,
    demoUrl: parsed.data.demoUrl,
  };
  return { ok: true, value, entered: { ...value } };
}
