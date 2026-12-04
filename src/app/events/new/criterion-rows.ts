/** One criterion row of the create-event form. `key` identifies it across edits. */
export type CriterionRow = { key: number; name: string; weight: string };

/**
 * The rows with one blank row added at the end, under a new key.
 * `submittedKeys` are the keys of the rows of the last submit.
 */
export function addBlankRow(
  rows: readonly CriterionRow[],
  // Stub for the RED step of plan 3/4: not used yet.
  submittedKeys: readonly number[],
): CriterionRow[] {
  const key = rows.reduce((max, row) => Math.max(max, row.key), -1) + 1;
  return [...rows, { key, name: "", weight: "" }];
}
