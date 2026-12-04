import { describe, expect, it } from "vitest";
import {
  addBlankRow,
  type CriterionRow,
} from "@/app/events/new/criterion-rows";

function row(key: number, name = "", weight = ""): CriterionRow {
  return { key, name, weight };
}

describe("addBlankRow", () => {
  it("appends a blank row with the key after the largest one", () => {
    expect(addBlankRow([row(0, "Pitch", "60"), row(3, "Code", "40")])).toEqual([
      row(0, "Pitch", "60"),
      row(3, "Code", "40"),
      row(4),
    ]);
  });

  it("starts at key 0 when there are no rows", () => {
    expect(addBlankRow([])).toEqual([row(0)]);
  });

  it("keeps the existing rows in order and doesn't change the input", () => {
    const rows = [row(2, "Design", "20"), row(0, "Pitch", "80")];

    const added = addBlankRow(rows);

    expect(added.slice(0, 2)).toEqual(rows);
    expect(rows).toEqual([row(2, "Design", "20"), row(0, "Pitch", "80")]);
  });
});
