import fc from "fast-check";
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
    expect(
      addBlankRow([row(0, "Pitch", "60"), row(3, "Code", "40")], []),
    ).toEqual([row(0, "Pitch", "60"), row(3, "Code", "40"), row(4)]);
  });

  it("starts at key 0 when there are no rows", () => {
    expect(addBlankRow([], [])).toEqual([row(0)]);
  });

  it("keeps the existing rows in order and doesn't change the input", () => {
    const rows = [row(2, "Design", "20"), row(0, "Pitch", "80")];

    const added = addBlankRow(rows, []);

    expect(added.slice(0, 2)).toEqual(rows);
    expect(rows).toEqual([row(2, "Design", "20"), row(0, "Pitch", "80")]);
  });
});

describe("addBlankRow after a failed submit", () => {
  it("doesn't reuse the key of a submitted row that was removed", () => {
    // Rows 0, 1, 2 were submitted, then row 2 (with an error) was removed.
    const submittedKeys = [0, 1, 2];

    const added = addBlankRow([row(0, "Pitch"), row(1, "Code")], submittedKeys);

    const newKey = added[2]?.key;
    expect(submittedKeys).not.toContain(newKey);
    expect([0, 1]).not.toContain(newKey);
  });

  it("always gives a key that no row on screen and no submitted row has", () => {
    const keys = fc.uniqueArray(fc.nat({ max: 20 }), { maxLength: 10 });
    fc.assert(
      fc.property(keys, keys, (rowKeys, submittedKeys) => {
        const added = addBlankRow(
          rowKeys.map((key) => row(key)),
          submittedKeys,
        );

        const newKey = added[added.length - 1]?.key;
        expect(added).toHaveLength(rowKeys.length + 1);
        expect(rowKeys).not.toContain(newKey);
        expect(submittedKeys).not.toContain(newKey);
      }),
    );
  });
});
