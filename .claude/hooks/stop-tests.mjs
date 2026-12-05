// Stop hook: when src/ has uncommitted changes (staged, unstaged, or
// untracked), runs `npm test`, and if it fails, tells Claude to fix the
// failure before stopping. It does nothing when stop_hook_active is set, so
// it can block at most once in a row. Missing git or bad input fails open.
import { note, projectRoot, readInput, run } from "./lib.mjs";

const TEST_TIMEOUT_MS = 240_000;
const OUTPUT_TAIL_CHARS = 3_000;
// Matches ANSI escape sequences (colors, cursor moves).
const ANSI = /\u001b\[[0-9;?]*[ -/]*[@-~]/g;

async function main() {
  const input = await readInput();
  if (!input) {
    note("stop-tests: input is not a JSON object; not checking.");
    return 0;
  }
  if (input.stop_hook_active) return 0;

  const root = projectRoot(input);
  const status = run(
    "git",
    ["status", "--porcelain", "-z", "--untracked-files=all", "--", "src"],
    { cwd: root },
  );
  if (status.error || status.status !== 0) {
    note("stop-tests: git status failed; not running the tests.");
    return 0;
  }
  if (status.stdout === "") return 0;

  // `npm` is a .cmd shim on Windows, so this one call needs a shell. The
  // command is a fixed string with nothing interpolated.
  const tests = run("npm test", [], {
    shell: true,
    cwd: root,
    timeout: TEST_TIMEOUT_MS,
    maxBuffer: 16 * 1024 * 1024,
    env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" },
  });
  if (!tests.error && tests.status === 0) return 0;

  const timedOut = tests.error?.code === "ETIMEDOUT";
  const output = `${tests.stdout ?? ""}\n${tests.stderr ?? ""}`
    .replace(ANSI, "")
    .trim()
    .slice(-OUTPUT_TAIL_CHARS);
  const reason =
    `There are uncommitted changes under src/ and npm test failed` +
    `${timedOut ? " (timed out)" : ""}. Fix the failure before stopping; ` +
    `don't edit or weaken a test to make it pass.\n\n${output}`;
  process.stdout.write(JSON.stringify({ decision: "block", reason }));
  return 0;
}

try {
  process.exitCode = await main();
} catch (error) {
  note(`stop-tests: unexpected error, not blocking: ${error}`);
  process.exitCode = 0;
}
