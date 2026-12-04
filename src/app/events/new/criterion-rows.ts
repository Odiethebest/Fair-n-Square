/** One criterion row of the create-event form. `key` identifies it across edits. */
export type CriterionRow = { key: number; name: string; weight: string };

/** The rows with one blank row added at the end, under a new key. */
export function addBlankRow(rows: readonly CriterionRow[]): CriterionRow[] {
  const key = rows.reduce((max, row) => Math.max(max, row.key), -1) + 1;
  return [...rows, { key, name: "", weight: "" }];
}
