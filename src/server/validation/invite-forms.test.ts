import { describe, expect, it } from "vitest";
import { generateInviteToken } from "@/server/invite-token";
import { MAX_FORM_FIELD_LENGTH } from "@/server/validation/create-event-form";
import {
  parseAddTeamForm,
  parseCreateInviteForm,
  parseInviteToken,
  parseRevokeInviteForm,
} from "@/server/validation/invite-forms";

/** A syntactically valid cuid, as Prisma generates them. */
const CUID = "cm4a1b2c3d4e5f6g7h8i9j0kl";

function form(fields: Record<string, string | Blob>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    data.append(name, value);
  }
  return data;
}

const INVALID = { ok: false, error: "invalid_request" };

describe("parseAddTeamForm", () => {
  it("passes the name through as typed, for the domain to trim and check", () => {
    expect(parseAddTeamForm(form({ name: "  Quiet Hours " }))).toEqual({
      ok: true,
      value: { name: "  Quiet Hours " },
    });
  });

  it("passes a blank name through, so the domain reports it", () => {
    expect(parseAddTeamForm(form({ name: "" }))).toEqual({
      ok: true,
      value: { name: "" },
    });
  });

  it.each([
    ["no name field", form({})],
    ["a file instead of a name", form({ name: new Blob(["x"]) })],
    [
      "a name over the payload cap",
      form({ name: "a".repeat(MAX_FORM_FIELD_LENGTH + 1) }),
    ],
  ])("rejects %s as invalid_request", (_label, data) => {
    expect(parseAddTeamForm(data)).toEqual(INVALID);
  });
});

describe("parseCreateInviteForm", () => {
  it("reads a judge invite, which has no team", () => {
    expect(parseCreateInviteForm(form({ role: "JUDGE" }))).toEqual({
      ok: true,
      value: { role: "JUDGE" },
    });
  });

  it("reads a team invite with its team ID", () => {
    expect(parseCreateInviteForm(form({ role: "TEAM", teamId: CUID }))).toEqual(
      { ok: true, value: { role: "TEAM", teamId: CUID } },
    );
  });

  it.each([
    ["no role", form({})],
    ["an organizer invite", form({ role: "ORGANIZER" })],
    ["a judge invite with a team", form({ role: "JUDGE", teamId: CUID })],
    ["a team invite without a team", form({ role: "TEAM" })],
    [
      "a team invite with a malformed team ID",
      form({ role: "TEAM", teamId: "not a cuid" }),
    ],
  ])("rejects %s as invalid_request", (_label, data) => {
    expect(parseCreateInviteForm(data)).toEqual(INVALID);
  });
});

describe("parseRevokeInviteForm", () => {
  it("reads the invite ID", () => {
    expect(parseRevokeInviteForm(form({ inviteId: CUID }))).toEqual({
      ok: true,
      value: { inviteId: CUID },
    });
  });

  it.each([
    ["no invite ID", form({})],
    ["a malformed invite ID", form({ inviteId: "1; DROP TABLE" })],
  ])("rejects %s as invalid_request", (_label, data) => {
    expect(parseRevokeInviteForm(data)).toEqual(INVALID);
  });
});

describe("parseInviteToken", () => {
  it("accepts a token we generate", () => {
    const { token } = generateInviteToken();
    expect(parseInviteToken(token)).toEqual({ ok: true, value: token });
  });

  it.each([
    ["undefined", undefined],
    ["null", null],
    ["a number", 42],
    ["an empty string", ""],
    ["a short string", "abc"],
    ["a token with a trailing newline", `${"a".repeat(43)}\n`],
    ["an array of tokens", ["a".repeat(43)]],
  ])("rejects %s", (_label, value) => {
    expect(parseInviteToken(value)).toEqual({ ok: false });
  });
});
