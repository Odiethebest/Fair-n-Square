// Checks the E2E workflow (#61). It is the only workflow besides deploy.yml
// that reads a secret: the E2E Clerk instance's secret key, which can manage
// that instance's users. So only the step that runs the tests gets it, fork
// PRs (which get no secrets) skip the job, the checkout keeps no token, and
// the only upload is a failed run's screenshots: never a Playwright trace,
// which would record Clerk's cookies, or the HTML report, which records
// Clerk's token URLs. Run with `npm run test:hooks`, which CI runs too. The
// workflow is read as text, as in deploy.test.mjs, so no YAML parser is
// needed.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const WORKFLOW = path.join(ROOT, ".github", "workflows", "e2e.yml");
const PLAYWRIGHT_CONFIG = path.join(ROOT, "playwright.config.ts");

const read = (file) =>
  fs.existsSync(file)
    ? fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n")
    : "";
const text = read(WORKFLOW);

const JOB = "organizer";
const TEST_STEP_RUN = "npm run test:e2e";
const TEST_STEP_ENV = {
  E2E_CLERK_SECRET_KEY: "${{ secrets.E2E_CLERK_SECRET_KEY }}",
  E2E_CLERK_PUBLISHABLE_KEY: "${{ vars.E2E_CLERK_PUBLISHABLE_KEY }}",
  E2E_ORGANIZER_EMAIL: "${{ vars.E2E_ORGANIZER_EMAIL }}",
};

const indentOf = (line) => line.search(/\S/);
const isComment = (line) => /^\s*#/.test(line);
const lines = text.split("\n");
const codeLines = lines.filter((line) => !isComment(line));

/** `KEY: value` lines as an object. */
function pairs(block) {
  const result = {};
  for (const line of block) {
    const match = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line.trim());
    if (match) result[match[1]] = match[2];
  }
  return result;
}

/** The lines nested under the line at `start`, comments left out. */
function nested(all, start, keyIndent) {
  const body = [];
  for (const line of all.slice(start + 1)) {
    if (line.trim() !== "" && !isComment(line) && indentOf(line) <= keyIndent) {
      break;
    }
    if (!isComment(line)) body.push(line);
  }
  return body;
}

/** A top-level block (`permissions:`, `on:`, `env:`) as its nested lines, without blank ones. */
function topLevel(key) {
  const start = lines.findIndex((line) => line === `${key}:`);
  return start < 0
    ? null
    : nested(lines, start, 0).filter((line) => line.trim() !== "");
}

/** The job's lines, from `  organizer:` to the next job. */
function job() {
  const start = lines.findIndex((line) => line === `  ${JOB}:`);
  assert.ok(start >= 0, `e2e.yml has the ${JOB} job`);
  return [lines[start], ...nested(lines, start, 2)];
}

/** The job's steps: run script, env, and full text. */
function steps() {
  const jobLines = job();
  const start = jobLines.findIndex((line) => line === "    steps:");
  assert.ok(start >= 0, `${JOB} has steps`);
  const result = [];
  for (const line of jobLines.slice(start + 1)) {
    if (line.startsWith("      - ")) result.push([line]);
    else if (result.length > 0) result.at(-1).push(line);
  }
  return result.map((stepLines) => {
    const runLine = stepLines.find((line) => /^( {6}- | {8})run:/.test(line));
    const envStart = stepLines.findIndex((line) => /^ {8}env:\s*$/.test(line));
    return {
      run: runLine ? runLine.replace(/^( {6}- | {8})run:/, "").trim() : "",
      env: envStart < 0 ? {} : pairs(nested(stepLines, envStart, 8)),
      text: stepLines.join("\n"),
    };
  });
}

const count = (all, pattern) =>
  all.reduce(
    (sum, line) => sum + (line.match(new RegExp(pattern, "g")) ?? []).length,
    0,
  );

test("the E2E workflow exists", () => {
  assert.ok(text !== "", ".github/workflows/e2e.yml exists");
});

test("it runs on every PR and every push to main, with read-only permissions", () => {
  const on = topLevel("on");
  assert.ok(on !== null, "e2e.yml has an on: block");
  assert.ok(
    on.some((line) => line.trim() === "pull_request:"),
    "it runs on pull_request",
  );
  assert.ok(
    on.join("\n").includes("push:\n    branches: [main]"),
    "it runs on pushes to main",
  );
  assert.deepEqual(topLevel("permissions"), ["  contents: read"]);
});

test("fork PRs, which get no secrets, skip the job", () => {
  const condition = job().find((line) => line.startsWith("    if:"));
  assert.equal(
    condition,
    "    if: github.event_name == 'push' || github.event.pull_request.head.repo.full_name == github.repository",
  );
});

test("every checkout keeps no token", () => {
  const checkouts = steps().filter((step) =>
    /uses: actions\/checkout@/.test(step.text),
  );
  assert.ok(checkouts.length > 0, "the job checks out the code");
  for (const step of checkouts) {
    assert.match(step.text, /persist-credentials: false/);
  }
});

test("only the step that runs the tests gets the Clerk keys and the test user", () => {
  const all = steps();
  const runs = all.filter((step) => step.run === TEST_STEP_RUN);
  assert.equal(runs.length, 1, `one step runs ${TEST_STEP_RUN}`);
  assert.deepEqual(runs[0].env, TEST_STEP_ENV);
  for (const step of all.filter((step) => step.run !== TEST_STEP_RUN)) {
    assert.doesNotMatch(step.text, /E2E_CLERK_|E2E_ORGANIZER_EMAIL/);
  }
  assert.doesNotMatch(
    (topLevel("env") ?? []).join("\n"),
    /E2E_CLERK_|E2E_ORGANIZER_EMAIL/,
    "the workflow's env has none of them",
  );
});

test("the workflow reads no other secret, and never all of them", () => {
  assert.equal(count(codeLines, "secrets\\."), 1);
  for (const pattern of [
    /toJSON\(\s*secrets\s*\)/,
    /secrets\s*\[/,
    /secrets:\s*inherit/,
  ]) {
    assert.ok(!codeLines.some((line) => pattern.test(line)), `no ${pattern}`);
  }
});

test("the browser and the Prisma client are ready before the tests run", () => {
  const all = steps();
  const install = all.findIndex(
    (step) => step.run === "npx playwright install --with-deps chromium",
  );
  const generate = all.findIndex((step) => step.run === "npm run db:generate");
  const tests = all.findIndex((step) => step.run === TEST_STEP_RUN);
  assert.ok(install >= 0 && install < tests, "Chromium is installed first");
  assert.ok(generate >= 0 && generate < tests, "the client is generated first");
});

test("only failure screenshots are uploaded, and Playwright records no traces or videos", () => {
  // The HTML report records @clerk/testing's requests with their URLs, which
  // carry the test instance's `__clerk_db_jwt` and testing token, and any
  // signed-in GitHub user can download an artifact (#61). So CI uploads only
  // the PNG screenshots of a failed run, kept briefly.
  const uploads = steps().filter((step) =>
    /uses: actions\/upload-artifact@/.test(step.text),
  );
  assert.equal(uploads.length, 1, "one upload");
  const upload = uploads[0].text;
  assert.match(upload, /^ {8}if: \$\{\{ failure\(\) \}\}$/m, "only on failure");
  assert.match(upload, /^ {10}path: test-results\/\*\*\/\*\.png$/m);
  assert.match(upload, /^ {10}retention-days: 3$/m);
  assert.doesNotMatch(codeLines.join("\n"), /playwright-report/);

  const config = read(PLAYWRIGHT_CONFIG);
  assert.match(config, /^\s*trace: "off",$/m);
  assert.match(config, /^\s*video: "off",$/m);
  // CI writes no HTML report at all; local runs still get one.
  assert.match(
    config,
    /^\s*reporter: process\.env\.CI\s*\?\s*\[\["list"\]\]\s*:\s*\[\["list"\], \["html", \{ open: "never" \}\]\],$/m,
  );
});

test("the Playwright config masks Clerk tokens in console output before anything else runs", () => {
  // @clerk/testing logs FAPI URLs that carry `__clerk_db_jwt` when a test
  // ends with a request in flight, and CI logs are public (#61).
  const config = read(PLAYWRIGHT_CONFIG);
  assert.match(
    config,
    /^import \{\s*installConsoleRedaction,\s*installOutputRedaction,?\s*\} from "\.\/e2e\/support\/redact-logs";$/m,
  );
  const dotenv = config.search(/^loadDotenv\(/m);
  // The list reporter prints a failed test's error with process.stdout.write,
  // not through console, so both streams are wrapped too.
  for (const call of [
    /^installConsoleRedaction\(\);$/m,
    /^installOutputRedaction\(process\.stdout\);$/m,
    /^installOutputRedaction\(process\.stderr\);$/m,
  ]) {
    const at = config.search(call);
    assert.ok(at > 0, `${call.source} is called at the top level`);
    assert.ok(
      at < dotenv,
      "it is called before .env is loaded or any key is read",
    );
  }
});
