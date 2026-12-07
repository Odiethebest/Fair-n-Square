import { describe, expect, it } from "vitest";
import {
  parseJudgeConflictForm,
  parseOrganizerConflictForm,
} from "./conflict-form";

const TEAM_ID = "ckteam0000000000000000001";
const JUDGE_ID = "ckjudge000000000000000001";

function form(fields: Record<string, string | Blob>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    data.set(name, value);
  }
  return data;
}

describe("parseJudgeConflictForm", () => {
  it("reads the team ID", () => {
    expect(
      parseJudgeConflictForm(form({ eventId: "x", teamId: TEAM_ID })),
    ).toEqual({ ok: true, value: { teamId: TEAM_ID } });
  });

  it("ignores a judge ID sent by the client: the judge is the caller", () => {
    expect(
      parseJudgeConflictForm(form({ teamId: TEAM_ID, judgeId: JUDGE_ID })),
    ).toEqual({ ok: true, value: { teamId: TEAM_ID } });
  });

  it.each([
    ["a missing team ID", {}],
    ["a team ID that isn't a cuid", { teamId: "not-a-cuid" }],
    ["an empty team ID", { teamId: "" }],
    ["a file instead of text", { teamId: new Blob([TEAM_ID]) }],
  ])("refuses %s with invalid_request", (_label, fields) => {
    expect(parseJudgeConflictForm(form(fields))).toEqual({
      ok: false,
      error: "invalid_request",
    });
  });
});

describe("parseOrganizerConflictForm", () => {
  it("reads the judge and team IDs", () => {
    expect(
      parseOrganizerConflictForm(
        form({ eventId: "x", judgeId: JUDGE_ID, teamId: TEAM_ID }),
      ),
    ).toEqual({ ok: true, value: { judgeId: JUDGE_ID, teamId: TEAM_ID } });
  });

  it.each([
    ["a missing judge ID", { teamId: TEAM_ID }],
    ["a missing team ID", { judgeId: JUDGE_ID }],
    ["a judge ID that isn't a cuid", { judgeId: "x", teamId: TEAM_ID }],
    ["a team ID that isn't a cuid", { judgeId: JUDGE_ID, teamId: "x" }],
    [
      "a file instead of text",
      { judgeId: new Blob([JUDGE_ID]), teamId: TEAM_ID },
    ],
  ])("refuses %s with invalid_request", (_label, fields) => {
    expect(parseOrganizerConflictForm(form(fields))).toEqual({
      ok: false,
      error: "invalid_request",
    });
  });
});
