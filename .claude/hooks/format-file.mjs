// PostToolUse hook (Write | Edit): runs the project's Prettier on the file
// Claude just wrote. It never formats files under the evidence folders, even
// new ones, and Prettier itself skips .prettierignore entries and unsupported
// file types. It never blocks: a parse error is passed to Claude as context.
import fs from "node:fs";
import path from "node:path";

import {
  note,
  projectRoot,
  protectedArea,
  readInput,
  resolveProjectPath,
  run,
} from "./lib.mjs";

function prettierBin(root) {
  // FNS_PRETTIER_BIN exists for the hook tests, whose fixtures have no
  // node_modules.
  return (
    process.env.FNS_PRETTIER_BIN ||
    path.join(root, "node_modules", "prettier", "bin", "prettier.cjs")
  );
}

async function main() {
  const input = await readInput();
  if (!input) return 0;
  const filePath = input.tool_input?.file_path;
  if (typeof filePath !== "string") return 0;

  const root = projectRoot(input);
  const target = resolveProjectPath(filePath, root, input.cwd);
  if (!target) return 0;
  if (protectedArea(target.rel)) return 0;
  if (!fs.existsSync(target.abs) || !fs.statSync(target.abs).isFile()) {
    return 0;
  }

  const bin = prettierBin(root);
  if (!fs.existsSync(bin)) {
    note(
      `format-file: Prettier is not installed (${bin}); run npm install. Skipped ${target.rel}.`,
    );
    return 0;
  }

  // The same binary `npx prettier` would run, started without a shell.
  const result = run(
    process.execPath,
    [bin, "--write", "--ignore-unknown", "--log-level=warn", target.abs],
    { cwd: root, timeout: 25_000 },
  );
  if (!result.error && result.status === 0) return 0;

  const detail = (result.error ? String(result.error) : result.stderr || "")
    .split(/\r?\n/)
    .slice(0, 20)
    .join("\n");
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PostToolUse",
        additionalContext: `Prettier could not format ${target.rel}:\n${detail}`,
      },
    }),
  );
  return 0;
}

try {
  process.exitCode = await main();
} catch (error) {
  note(`format-file: unexpected error, skipped formatting: ${error}`);
  process.exitCode = 0;
}
