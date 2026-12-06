import { describe, expect, it } from "vitest";
import {
  MAX_DEMO_URL_LENGTH,
  MAX_DESCRIPTION_LENGTH,
  MAX_TABLE_NUMBER_LENGTH,
} from "@/domain/team-details";
import { parseTeamDetailsForm } from "./team-details-form";

function form(fields: Record<string, string | Blob>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    data.append(name, value);
  }
  return data;
}

describe("parseTeamDetailsForm", () => {
  it("returns the three fields as typed, for the domain and for redisplay", () => {
    const fields = {
      description: "  Our project  ",
      tableNumber: " 12 ",
      demoUrl: " https://demo.example ",
    };
    expect(parseTeamDetailsForm(form(fields))).toEqual({
      ok: true,
      value: fields,
      entered: fields,
    });
  });

  it("reads a missing field as blank", () => {
    expect(parseTeamDetailsForm(form({}))).toEqual({
      ok: true,
      value: { description: "", tableNumber: "", demoUrl: "" },
      entered: { description: "", tableNumber: "", demoUrl: "" },
    });
  });

  it("stores the browser's CRLF line breaks as LF", () => {
    const result = parseTeamDetailsForm(
      form({ description: "one\r\ntwo\rthree" }),
    );
    expect(result).toMatchObject({
      ok: true,
      value: { description: "one\ntwo\nthree" },
      entered: { description: "one\ntwo\nthree" },
    });
  });

  it("ignores any teamId or name the client sends", () => {
    const result = parseTeamDetailsForm(
      form({ teamId: "ckother00000000000000000", name: "Renamed" }),
    );
    expect(result.ok && Object.keys(result.value).sort()).toEqual([
      "demoUrl",
      "description",
      "tableNumber",
    ]);
  });

  it("lets a value just over the domain's limit through, so the domain names the error", () => {
    const result = parseTeamDetailsForm(
      form({ description: "x".repeat(MAX_DESCRIPTION_LENGTH + 1) }),
    );
    expect(result.ok).toBe(true);
  });

  it.each([
    ["description", 2 * MAX_DESCRIPTION_LENGTH],
    ["tableNumber", 2 * MAX_TABLE_NUMBER_LENGTH],
    ["demoUrl", 2 * MAX_DEMO_URL_LENGTH],
  ])(
    "accepts %s up to twice the domain's limit and refuses anything longer",
    (field, cap) => {
      expect(parseTeamDetailsForm(form({ [field]: "x".repeat(cap) })).ok).toBe(
        true,
      );
      expect(
        parseTeamDetailsForm(form({ [field]: "x".repeat(cap + 1) })),
      ).toEqual({ ok: false, error: "invalid_request" });
    },
  );

  it("refuses a file in place of text", () => {
    expect(
      parseTeamDetailsForm(form({ description: new Blob(["x"]) })),
    ).toEqual({ ok: false, error: "invalid_request" });
  });
});
