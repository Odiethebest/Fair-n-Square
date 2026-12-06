import { z } from "zod";
import type {
  JoinErrorCode,
  JoinInvite,
  TeamNameErrorCode,
} from "@/domain/invites";
import { INVITE_TOKEN_PATTERN } from "@/server/invite-token";
import { MAX_FORM_FIELD_LENGTH } from "@/server/validation/create-event-form";

export type FormError<Code extends string> = {
  code: Code;
  path: (string | number)[];
};

/** A link just created. Shown once: only its hash is stored. */
export type NewInviteLink = { joinPath: string };

export type AddTeamErrorCode = TeamNameErrorCode | "invalid_request";

/**
 * What the add-team action returns. On success, `link` is the new team's
 * join link; on failure, `entered` echoes the name as submitted.
 */
export type AddTeamState = {
  errors: FormError<AddTeamErrorCode>[];
  entered?: { name: string };
  link?: NewInviteLink & { teamName: string };
};

export type CreateInviteErrorCode = "invalid_request";

/** What the create-invite action returns: the new link, or errors. */
export type CreateInviteState = {
  errors: FormError<CreateInviteErrorCode>[];
  link?: NewInviteLink;
};

export type RevokeInviteErrorCode = "invalid_request" | "invite_not_found";

export type RevokeInviteState = {
  errors: FormError<RevokeInviteErrorCode>[];
  /** True after this form revoked an invite, so the page can refresh. */
  revoked?: boolean;
};

/**
 * `invite_invalid` covers a malformed, unknown, expired, or revoked token
 * alike, so the response never says which.
 */
export type AcceptInviteErrorCode = "invite_invalid" | JoinErrorCode;

export type AcceptInviteState = { errors: FormError<AcceptInviteErrorCode>[] };

type Parsed<T> =
  { ok: true; value: T } | { ok: false; error: "invalid_request" };

const addTeamFormSchema = z.object({
  name: z.string().max(MAX_FORM_FIELD_LENGTH),
});

/** Reads the add-team form. The name's rules are validateTeamName's. */
export function parseAddTeamForm(formData: FormData): Parsed<{ name: string }> {
  const parsed = addTeamFormSchema.safeParse({ name: formData.get("name") });
  return parsed.success
    ? { ok: true, value: parsed.data }
    : { ok: false, error: "invalid_request" };
}

const createInviteFormSchema = z.discriminatedUnion("role", [
  z.object({ role: z.literal("JUDGE"), teamId: z.null() }),
  z.object({ role: z.literal("TEAM"), teamId: z.cuid() }),
]);

/**
 * Reads a create-invite form: a JUDGE invite with no team, or a TEAM invite
 * with a team ID. Whether the team belongs to the event is the action's
 * check; the event ID is left to requireEventRole.
 */
export function parseCreateInviteForm(formData: FormData): Parsed<JoinInvite> {
  const parsed = createInviteFormSchema.safeParse({
    role: formData.get("role"),
    teamId: formData.get("teamId"),
  });
  if (!parsed.success) {
    return { ok: false, error: "invalid_request" };
  }
  const form = parsed.data;
  return {
    ok: true,
    value:
      form.role === "JUDGE"
        ? { role: "JUDGE" }
        : { role: "TEAM", teamId: form.teamId },
  };
}

const revokeInviteFormSchema = z.object({ inviteId: z.cuid() });

/** Reads a revoke form. Whether the invite is in the event is the action's check. */
export function parseRevokeInviteForm(
  formData: FormData,
): Parsed<{ inviteId: string }> {
  const parsed = revokeInviteFormSchema.safeParse({
    inviteId: formData.get("inviteId"),
  });
  return parsed.success
    ? { ok: true, value: parsed.data }
    : { ok: false, error: "invalid_request" };
}

const inviteTokenSchema = z.string().regex(INVITE_TOKEN_PATTERN);

/** A token from a URL or form, if it has the shape of one we issue. */
export function parseInviteToken(
  value: unknown,
): { ok: true; value: string } | { ok: false } {
  const parsed = inviteTokenSchema.safeParse(value);
  return parsed.success ? { ok: true, value: parsed.data } : { ok: false };
}
