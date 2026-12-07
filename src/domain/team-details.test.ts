import { describe, expect, it } from "vitest";
import {
  canEditTeamDetails,
  MAX_DEMO_URL_LENGTH,
  MAX_DESCRIPTION_LENGTH,
  MAX_TABLE_NUMBER_LENGTH,
  validateTeamDetails,
  type TeamDetailsInput,
} from "./team-details";

const BLANK: TeamDetailsInput = {
  description: "",
  tableNumber: "",
  demoUrl: "",
};

function input(overrides: Partial<TeamDetailsInput>): TeamDetailsInput {
  return { ...BLANK, ...overrides };
}

describe("canEditTeamDetails", () => {
  it.each([
    ["DRAFT", true],
    ["JUDGING", true],
    ["CLOSED", false],
    ["RELEASED", false],
  ] as const)("is %s → %s", (status, expected) => {
    expect(canEditTeamDetails(status)).toBe(expected);
  });
});

describe("validateTeamDetails", () => {
  it("trims every field and keeps the values", () => {
    expect(
      validateTeamDetails(
        input({
          description: "  A tool for judges.\nLine two.  ",
          tableNumber: " B4 ",
          demoUrl: " https://demo.example/app ",
        }),
      ),
    ).toEqual({
      ok: true,
      value: {
        description: "A tool for judges.\nLine two.",
        tableNumber: "B4",
        demoUrl: "https://demo.example/app",
      },
    });
  });

  it("turns blank or whitespace-only fields into null, so a save can clear them", () => {
    expect(
      validateTeamDetails(
        input({ description: "   ", tableNumber: "\n", demoUrl: " " }),
      ),
    ).toEqual({
      ok: true,
      value: { description: null, tableNumber: null, demoUrl: null },
    });
  });

  it("keeps markup in the description as plain text", () => {
    const description = "<script>alert(1)</script> & <b>bold</b>";
    const result = validateTeamDetails(input({ description }));
    expect(result).toEqual({
      ok: true,
      value: { description, tableNumber: null, demoUrl: null },
    });
  });

  describe("length limits, counted after trimming", () => {
    it.each([
      ["description", MAX_DESCRIPTION_LENGTH, "description_too_long"],
      ["tableNumber", MAX_TABLE_NUMBER_LENGTH, "table_number_too_long"],
    ] as const)(
      "accepts %s at its limit and refuses one character more",
      (field, limit, code) => {
        expect(
          validateTeamDetails(input({ [field]: ` ${"x".repeat(limit)} ` })).ok,
        ).toBe(true);
        expect(
          validateTeamDetails(input({ [field]: "x".repeat(limit + 1) })),
        ).toEqual({ ok: false, errors: [{ code, path: [field] }] });
      },
    );

    it("accepts a demo URL at its limit and refuses one character more", () => {
      const prefix = "https://demo.example/";
      const atLimit = prefix + "a".repeat(MAX_DEMO_URL_LENGTH - prefix.length);
      expect(validateTeamDetails(input({ demoUrl: atLimit }))).toEqual({
        ok: true,
        value: { description: null, tableNumber: null, demoUrl: atLimit },
      });
      expect(validateTeamDetails(input({ demoUrl: `${atLimit}a` }))).toEqual({
        ok: false,
        errors: [{ code: "demo_url_too_long", path: ["demoUrl"] }],
      });
    });
  });

  describe("demo URL", () => {
    it.each([
      ["http://demo.example", "http://demo.example/"],
      ["https://demo.example/a?b=c#d", "https://demo.example/a?b=c#d"],
      ["HTTPS://Demo.Example/Path", "https://demo.example/Path"],
    ])("accepts %s and stores it normalized as %s", (raw, stored) => {
      expect(validateTeamDetails(input({ demoUrl: raw }))).toEqual({
        ok: true,
        value: { description: null, tableNumber: null, demoUrl: stored },
      });
    });

    it.each([
      "javascript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "ftp://demo.example/file",
      "file:///etc/passwd",
      "mailto:team@example.com",
    ])("refuses the non-http scheme %s", (demoUrl) => {
      expect(validateTeamDetails(input({ demoUrl }))).toEqual({
        ok: false,
        errors: [{ code: "demo_url_not_http", path: ["demoUrl"] }],
      });
    });

    it.each(["demo.example", "not a url", "https://", "//demo.example"])(
      "refuses %s, which isn't an absolute URL",
      (demoUrl) => {
        expect(validateTeamDetails(input({ demoUrl }))).toEqual({
          ok: false,
          errors: [{ code: "demo_url_invalid", path: ["demoUrl"] }],
        });
      },
    );

    it.each([
      "https://user:secret@demo.example/",
      "https://user@demo.example/",
      "https://:secret@demo.example/",
    ])("refuses %s, which carries a user name or password", (demoUrl) => {
      expect(validateTeamDetails(input({ demoUrl }))).toEqual({
        ok: false,
        errors: [{ code: "demo_url_has_credentials", path: ["demoUrl"] }],
      });
    });
  });

  it("reports every failure, in field order", () => {
    expect(
      validateTeamDetails({
        description: "x".repeat(MAX_DESCRIPTION_LENGTH + 1),
        tableNumber: "x".repeat(MAX_TABLE_NUMBER_LENGTH + 1),
        demoUrl: "javascript:alert(1)",
      }),
    ).toEqual({
      ok: false,
      errors: [
        { code: "description_too_long", path: ["description"] },
        { code: "table_number_too_long", path: ["tableNumber"] },
        { code: "demo_url_not_http", path: ["demoUrl"] },
      ],
    });
  });
});
