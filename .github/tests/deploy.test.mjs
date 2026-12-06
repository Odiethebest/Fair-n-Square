// Checks which steps of the deploy workflow can read the Vercel token (#109).
// The token can read every Vercel environment's variables, so only the steps
// that call the Vercel API get it: `vercel pull` and `vercel deploy`. The
// install steps, `prisma generate`, the migration, and `vercel build` (which
// reads what `vercel pull` wrote to .vercel/) run without it. Run with
// `npm run test:hooks`, which CI runs too. The workflow is read as text, as in
// ai-review.test.mjs, so no YAML parser is needed.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const WORKFLOW = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "workflows",
  "deploy.yml",
);
const text = fs.readFileSync(WORKFLOW, "utf8").replace(/\r\n/g, "\n");

const VERCEL_SECRETS = ["VERCEL_TOKEN", "VERCEL_ORG_ID", "VERCEL_PROJECT_ID"];
const DEPLOY_JOBS = ["preview", "production"];

const indentOf = (line) => line.search(/\S/);
const isComment = (line) => /^\s*#/.test(line);

/** `KEY: value` lines, already dedented, as an object. */
function pairs(lines) {
  const result = {};
  for (const line of lines) {
    const match = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line.trim());
    if (match) result[match[1]] = match[2];
  }
  return result;
}

/** The lines nested under the line at `start`, until one is no deeper. */
function nested(lines, start, keyIndent) {
  const body = [];
  for (const line of lines.slice(start + 1)) {
    if (line.trim() !== "" && indentOf(line) <= keyIndent) break;
    body.push(line);
  }
  return body;
}

/** The workflow-level `env:`. */
function workflowEnv() {
  const lines = text.split("\n");
  const start = lines.findIndex((line) => line === "env:");
  return start < 0 ? {} : pairs(nested(lines, start, 0));
}

/** One job's lines, from its `  <name>:` line to the next job, without comments. */
function job(name) {
  const lines = text.split("\n");
  const start = lines.findIndex((line) => line === `  ${name}:`);
  assert.ok(start >= 0, `deploy.yml has a ${name} job`);
  return [lines[start], ...nested(lines, start, 2)].filter(
    (line) => !isComment(line),
  );
}

/** A job's own `env:`, the one every step of the job inherits. */
function jobEnv(name) {
  const lines = job(name);
  const start = lines.findIndex((line) => line === "    env:");
  return start < 0 ? {} : pairs(nested(lines, start, 4));
}

/**
 * A step's field: the value after `key:` on its line, or, for `key: |` or a
 * bare `key:`, the deeper lines after it. The key may sit on the `- ` line.
 */
function field(lines, key) {
  const pattern = new RegExp(`^( {6}- | {8})${key}:(.*)$`);
  const start = lines.findIndex((line) => pattern.test(line));
  if (start < 0) return null;
  const value = pattern.exec(lines[start])[2].trim();
  if (value !== "" && value !== "|") return value;
  return nested(lines, start, 8)
    .map((line) => line.trim())
    .filter((line) => line !== "")
    .join("\n");
}

/** A job's steps, in order: label, run script, env, and full text. */
function steps(jobName) {
  const lines = job(jobName);
  const start = lines.findIndex((line) => line === "    steps:");
  assert.ok(start >= 0, `${jobName} has steps`);
  const result = [];
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith("      - ")) result.push([line]);
    else if (result.length > 0) result.at(-1).push(line);
  }
  return result.map((stepLines) => {
    const env = field(stepLines, "env");
    return {
      label:
        field(stepLines, "name") ??
        field(stepLines, "run") ??
        field(stepLines, "uses"),
      run: field(stepLines, "run") ?? "",
      env: env === null ? {} : pairs(env.split("\n")),
      text: stepLines.join("\n"),
    };
  });
}

const callsVercelApi = (step) => /\bvercel (pull|deploy)\b/.test(step.run);

test("no workflow-level or job-level env holds the Vercel token or IDs", () => {
  const env = workflowEnv();
  for (const name of VERCEL_SECRETS) {
    assert.ok(!(name in env), `the workflow's env has no ${name}`);
  }
  for (const jobName of ["preview", "tip", "production"]) {
    const env = jobEnv(jobName);
    for (const name of VERCEL_SECRETS) {
      assert.ok(!(name in env), `${jobName}'s env has no ${name}`);
    }
  }
});

for (const jobName of DEPLOY_JOBS) {
  test(`${jobName}: only the vercel pull and vercel deploy steps get the token and IDs`, () => {
    const all = steps(jobName);
    const api = all.filter(callsVercelApi);
    assert.deepEqual(
      api.map((step) => /\bvercel (pull|deploy)\b/.exec(step.run)[1]),
      ["pull", "deploy"],
      `${jobName} runs vercel pull, then vercel deploy, once each`,
    );
    for (const step of api) {
      for (const name of VERCEL_SECRETS) {
        assert.equal(
          step.env[name],
          `\${{ secrets.${name} }}`,
          `"${step.label}" gets ${name} in its own env`,
        );
      }
    }
    for (const step of all.filter((step) => !callsVercelApi(step))) {
      assert.doesNotMatch(
        step.text,
        /VERCEL_(TOKEN|ORG_ID|PROJECT_ID)/,
        `"${step.label}" gets no Vercel secret`,
      );
    }
  });

  test(`${jobName}: the Prisma client is generated in its own step, before vercel build`, () => {
    const all = steps(jobName);
    const build = all.findIndex((step) => /\bvercel build\b/.test(step.run));
    const generate = all.findIndex(
      (step) => step.run === "npm run db:generate",
    );
    assert.ok(build >= 0, `${jobName} has a step that runs vercel build`);
    assert.doesNotMatch(
      all[build].run,
      /db:generate/,
      "the build step doesn't also generate the Prisma client",
    );
    assert.ok(
      generate >= 0 && generate < build,
      `${jobName} runs npm run db:generate in its own step before vercel build`,
    );
  });
}

test("nothing passes the token on the command line", () => {
  const code = text
    .split("\n")
    .filter((line) => !isComment(line))
    .join("\n");
  assert.doesNotMatch(code, /--token\b/);
});
