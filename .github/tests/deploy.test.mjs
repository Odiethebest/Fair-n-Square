// Checks which steps of the deploy workflow can read the Vercel token (#109).
// The token can read every Vercel environment's variables, so only the steps
// that call the Vercel API get it: `vercel pull` and `vercel deploy`. The
// install steps, `prisma generate`, the migration, and `vercel build` (which
// reads what `vercel pull` wrote to .vercel/) run without it, and the pull
// runs before any of the project's dependency code. Run with
// `npm run test:hooks`, which CI runs too. The workflow is read as text, as in
// ai-review.test.mjs, so no YAML parser is needed; the whole-file checks at
// the end catch what the step parser could miss.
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
const JOBS = ["preview", "tip", "production"];
const DEPLOY_JOBS = ["preview", "production"];
// What the steps that get the token run, exactly, so nothing else can run
// beside the Vercel CLI while the token is in the environment.
const TOKEN_STEP_RUNS = {
  preview: [
    "vercel pull --yes --environment=preview",
    'echo "url=$(vercel deploy --prebuilt)" >> "$GITHUB_OUTPUT"',
  ],
  production: [
    "vercel pull --yes --environment=production",
    'echo "url=$(vercel deploy --prebuilt --prod)" >> "$GITHUB_OUTPUT"',
  ],
};

const indentOf = (line) => line.search(/\S/);
const isComment = (line) => /^\s*#/.test(line);
const codeLines = text.split("\n").filter((line) => !isComment(line));

/** `KEY: value` lines, already dedented, as an object. */
function pairs(lines) {
  const result = {};
  for (const line of lines) {
    const match = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line.trim());
    if (match) result[match[1]] = match[2];
  }
  return result;
}

/**
 * The lines nested under the line at `start`, until a line of code is no
 * deeper. A comment never ends the block, whatever its indent.
 */
function nested(lines, start, keyIndent) {
  const body = [];
  for (const line of lines.slice(start + 1)) {
    if (line.trim() !== "" && !isComment(line) && indentOf(line) <= keyIndent) {
      break;
    }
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

/** How many times `pattern` occurs in `lines`. */
const count = (lines, pattern) =>
  lines.reduce(
    (sum, line) => sum + (line.match(new RegExp(pattern, "g")) ?? []).length,
    0,
  );

test("the workflow has exactly the preview, tip, and production jobs", () => {
  const lines = text.split("\n");
  const start = lines.findIndex((line) => line === "jobs:");
  assert.ok(start >= 0, "deploy.yml has jobs");
  const names = nested(lines, start, 0)
    .map((line) => /^ {2}([A-Za-z_][\w-]*):\s*$/.exec(line))
    .filter((match) => match !== null)
    .map((match) => match[1]);
  assert.deepEqual(names, JOBS);
});

test("no workflow-level or job-level env holds the Vercel token or IDs", () => {
  const env = workflowEnv();
  for (const name of VERCEL_SECRETS) {
    assert.ok(!(name in env), `the workflow's env has no ${name}`);
  }
  for (const jobName of JOBS) {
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
      api.map((step) => step.run),
      TOKEN_STEP_RUNS[jobName],
      `${jobName}'s token steps run vercel pull, then vercel deploy, and nothing else`,
    );
    for (const step of api) {
      assert.deepEqual(
        Object.keys(step.env).sort(),
        [...VERCEL_SECRETS].sort(),
        `"${step.label}" gets the token and IDs and no other variable`,
      );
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

  // Code that runs without the token can still change what a later step runs
  // on the same runner ($GITHUB_PATH, $GITHUB_ENV, or the global CLI). So the
  // pull runs before npm ci, the first step that runs the project's
  // dependency code.
  test(`${jobName}: the CLI is installed and vercel pull runs before npm ci`, () => {
    const all = steps(jobName);
    const install = all.findIndex(
      (step) => step.run === 'npm install -g "vercel@$VERCEL_CLI_VERSION"',
    );
    const pull = all.findIndex((step) => /\bvercel pull\b/.test(step.run));
    const ci = all.findIndex((step) => step.run === "npm ci");
    assert.ok(install >= 0, `${jobName} installs the pinned Vercel CLI`);
    assert.ok(ci >= 0, `${jobName} runs npm ci`);
    assert.ok(install < pull, "the CLI is installed before vercel pull");
    assert.ok(pull < ci, "vercel pull runs before npm ci");
  });
}

test("every reference to a Vercel secret is in a token step's env", () => {
  const inTokenSteps = DEPLOY_JOBS.flatMap((jobName) =>
    steps(jobName)
      .filter(callsVercelApi)
      .flatMap((step) => step.text.split("\n")),
  );
  assert.equal(
    count(codeLines, "secrets\\.VERCEL_"),
    count(inTokenSteps, "secrets\\.VERCEL_"),
    "no secrets.VERCEL_* outside the vercel pull and vercel deploy steps",
  );
  assert.equal(count(inTokenSteps, "secrets\\.VERCEL_"), 12);
});

test("no step reads every secret at once", () => {
  for (const pattern of [
    /toJSON\(\s*secrets\s*\)/,
    /secrets\s*\[/,
    /secrets:\s*inherit/,
  ]) {
    assert.ok(
      !codeLines.some((line) => pattern.test(line)),
      `deploy.yml has no ${pattern}`,
    );
  }
});

test("the token reaches the CLI only through env, never a flag or a later step", () => {
  assert.ok(
    !codeLines.some((line) => /--token\b/.test(line)),
    "no --token flag",
  );
  const mentions = codeLines.filter((line) => /VERCEL_TOKEN/.test(line));
  assert.ok(mentions.length > 0, "deploy.yml names VERCEL_TOKEN");
  for (const line of mentions) {
    assert.equal(
      line.trim(),
      "VERCEL_TOKEN: ${{ secrets.VERCEL_TOKEN }}",
      "VERCEL_TOKEN appears only as a step's env entry, never in a script",
    );
  }
});
