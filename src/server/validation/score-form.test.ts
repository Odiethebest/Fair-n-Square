import { describe, expect, it } from "vitest";
import { MAX_COMMENT_LENGTH } from "@/domain/judging";
import {
  MAX_COMMENT_FIELD_LENGTH,
  MAX_SCORE_FIELD_LENGTH,
  MAX_SCORE_FIELDS,
  parseScoreForm,
} from "@/server/validation/score-form";

const TEAM = "ckteam000000000000000001";
const IMPACT = "ckcrit000000000000000001";
const DEMO = "ckcrit000000000000000002";

function form(fields: [string, string | Blob][]): FormData {
  const data = new FormData();
  for (const [name, value] of fields) {
    data.append(name, value);
  }
  return data;
}

describe("parseScoreForm", () => {
  it("reads the team, one value per score field, and the comment, and echoes the raw text", () => {
    const result = parseScoreForm(
      form([
        ["eventId", "ignored here"],
        ["teamId", TEAM],
        [`score.${IMPACT}`, " 7 "],
        [`score.${DEMO}`, ""],
        ["comment", "Nice"],
      ]),
    );

    expect(result).toEqual({
      ok: true,
      value: {
        teamId: TEAM,
        scores: { [IMPACT]: 7, [DEMO]: null },
        comment: "Nice",
      },
      entered: { scores: { [IMPACT]: " 7 ", [DEMO]: "" }, comment: "Nice" },
    });
  });

  it("turns text that isn't a whole number into NaN, so the domain reports it", () => {
    const result = parseScoreForm(
      form([
        ["teamId", TEAM],
        [`score.${IMPACT}`, "7.5"],
        [`score.${DEMO}`, "seven"],
      ]),
    );

    expect(result.ok && result.value.scores[IMPACT]).toBeNaN();
    expect(result.ok && result.value.scores[DEMO]).toBeNaN();
  });

  it("leaves the comment's length to the domain, up to the payload cap", () => {
    const longest = "a".repeat(MAX_COMMENT_FIELD_LENGTH);
    const result = parseScoreForm(
      form([
        ["teamId", TEAM],
        ["comment", longest],
      ]),
    );

    // The cap must leave room for the domain's limit, so the domain, not the
    // parser, reports a comment that's too long (comment_too_long).
    expect(MAX_COMMENT_FIELD_LENGTH).toBeGreaterThan(MAX_COMMENT_LENGTH);
    expect(result.ok && result.value.comment).toBe(longest);
  });

  it("turns the CRLF line breaks a browser sends into LF, in the value and in what's echoed", () => {
    const result = parseScoreForm(
      form([
        ["teamId", TEAM],
        ["comment", "Line one\r\nLine two\rLine three"],
      ]),
    );

    expect(result.ok && result.value.comment).toBe(
      "Line one\nLine two\nLine three",
    );
    expect(result.ok && result.entered.comment).toBe(
      "Line one\nLine two\nLine three",
    );
  });

  it("treats a missing comment as empty", () => {
    const result = parseScoreForm(form([["teamId", TEAM]]));

    expect(result.ok && result.value.comment).toBe("");
  });

  it.each<[string, [string, string | Blob][]]>([
    ["no team", [[`score.${IMPACT}`, "5"]]],
    ["a team ID that isn't a cuid", [["teamId", "not-a-cuid"]]],
    [
      "a score field whose criterion ID isn't a cuid",
      [
        ["teamId", TEAM],
        ["score.x", "5"],
      ],
    ],
    [
      "a score longer than the cap",
      [
        ["teamId", TEAM],
        [`score.${IMPACT}`, "1".repeat(MAX_SCORE_FIELD_LENGTH + 1)],
      ],
    ],
    [
      "a comment longer than the cap",
      [
        ["teamId", TEAM],
        ["comment", "a".repeat(MAX_COMMENT_FIELD_LENGTH + 1)],
      ],
    ],
    [
      "a file instead of a score",
      [
        ["teamId", TEAM],
        [`score.${IMPACT}`, new Blob(["5"])],
      ],
    ],
  ])("returns invalid_request for %s", (_label, fields) => {
    expect(parseScoreForm(form(fields))).toEqual({
      ok: false,
      error: "invalid_request",
    });
  });

  it(`returns invalid_request for more than ${MAX_SCORE_FIELDS} score fields`, () => {
    const fields: [string, string][] = [["teamId", TEAM]];
    for (let i = 0; i <= MAX_SCORE_FIELDS; i += 1) {
      fields.push([`score.ckcrit${String(i).padStart(18, "0")}`, "5"]);
    }

    expect(parseScoreForm(form(fields))).toEqual({
      ok: false,
      error: "invalid_request",
    });
  });
});
