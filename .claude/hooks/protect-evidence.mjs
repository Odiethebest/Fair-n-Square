// PreToolUse hook (Write | Edit | NotebookEdit): blocks edits and overwrites
// of files that git already tracks under the evidence folders listed in
// lib.mjs. New and untracked files there stay writable, so a --create-only
// migration, a draft plan, and docs/plans/README.md can still be edited.
// Exit 2 blocks the call and shows stderr to Claude. Malformed input fails
// open (exit 0). Bash commands are not checked: see README.md.
import fs from "node:fs";

import {
  isTracked,
  matchProtectedRule,
  note,
  projectRoot,
  readInput,
  resolveProjectPath,
} from "./lib.mjs";

async function main() {
  const input = await readInput();
  if (!input) {
    note("protect-evidence: input is not a JSON object; allowing the call.");
    return 0;
  }
  const toolInput =
    input.tool_input && typeof input.tool_input === "object"
      ? input.tool_input
      : {};
  const filePath = toolInput.file_path ?? toolInput.notebook_path;
  if (typeof filePath !== "string") return 0;

  const root = projectRoot(input);
  const target = resolveProjectPath(filePath, root, input.cwd);
  if (!target) return 0;

  const rule = matchProtectedRule(target.rel);
  if (!rule) return 0;

  const tracked = isTracked(target.rel, root);
  // Without git, fall back to "exists on disk", which blocks more, not less.
  const existing = tracked ?? fs.existsSync(target.abs);
  if (!existing) return 0;

  const why =
    tracked === undefined
      ? "exists and git couldn't be asked whether it is tracked"
      : "is already tracked by git";
  note(
    `Blocked by .claude/hooks/protect-evidence.mjs: ${target.rel} ${why}. ` +
      `Rule: ${rule.rule} New files in ${rule.prefix} are still allowed.`,
  );
  return 2;
}

try {
  process.exitCode = await main();
} catch (error) {
  note(`protect-evidence: unexpected error, allowing the call: ${error}`);
  process.exitCode = 0;
}
