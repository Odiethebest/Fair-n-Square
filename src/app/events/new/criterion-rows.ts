/** One criterion row of the create-event form. `key` identifies it across edits. */
export type CriterionRow = { key: number; name: string; weight: string };

/**
 * The rows with one blank row added at the end, under a new key.
 * `submittedKeys` are the keys of the rows of the last submit. The form
 * matches that submit's errors to rows by key, so the new key must not be
 * one of them either, or a removed row's error would show on the new row.
 */
export function addBlankRow(
  rows: readonly CriterionRow[],
  submittedKeys: readonly number[],
): CriterionRow[] {
  const taken = [...rows.map((row) => row.key), ...submittedKeys];
  const key = taken.reduce((max, k) => Math.max(max, k), -1) + 1;
  return [...rows, { key, name: "", weight: "" }];
}
