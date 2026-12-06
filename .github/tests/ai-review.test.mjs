// Checks what Claude can reach in the AI review workflow, and the guard that
// keeps a token out of the posted review (#110). Run with `npm run test:hooks`,
// which CI runs too. Fake tokens are made at run time and never printed, so
// neither this file nor a failure message holds a string shaped like a secret.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const WORKFLOW = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "workflows",
  "ai-review.yml",
);
const text = fs.readFileSync(WORKFLOW, "utf8").replace(/\r\n/g, "\n");

/** One job's text, from its `  <name>:` line to the next job. */
function job(name) {
  const start = text.indexOf(`\n  ${name}:\n`);
  assert.ok(start >= 0, `ai-review.yml has a ${name} job`);
  const rest = text.slice(start + 1);
  const next = rest.search(/\n {2}[a-z][\w-]*:\n/);
  return next < 0 ? rest : rest.slice(0, next);
}

/** The rules in a `--flag "a,b,c"` line of the review's claude_args. */
function rules(flag) {
  const match = new RegExp(`^\\s+${flag} "([^"]*)"$`, "m").exec(job("review"));
  assert.ok(match, `claude_args has ${flag} "…"`);
  return match[1].split(",");
}

test("Claude may run only the read commands the review needs", () => {
  assert.match(job("review"), /^\s+--permission-mode default$/m);
  assert.deepEqual(rules("--allowedTools").sort(), [
    "Bash(gh issue view:*)",
    "Bash(gh pr diff:*)",
    "Bash(gh pr view:*)",
    "Bash(git diff HEAD^1 HEAD:*)",
    "Bash(git ls-files:*)",
  ]);
});

test("deny rules close the ways to secrets, whatever else allows them", () => {
  const denied = new Set(rules("--disallowedTools"));
  for (const rule of [
    "Edit",
    "Write",
    "NotebookEdit",
    "Skill",
    "WebFetch",
    "WebSearch",
    // Run code from the PR head.
    "Bash(npm:*)",
    "Bash(npx:*)",
    "Bash(node:*)",
    // jq and Go templates can print environment variables.
    "Bash(gh *--jq*)",
    "Bash(gh * -q*)",
    "Bash(gh *--template*)",
    "Bash(gh * -t*)",
    // Read any file, or write one.
    "Bash(git diff *--no-index*)",
    "Bash(git diff *--output*)",
    // The action puts the job's token in the origin URL in .git/config.
    "Read(./.git/**)",
    "Read(//proc/**)",
    "Read(//home/runner/work/_temp/**)",
    "Read(~/.claude/**)",
    "Read(~/.claude.json)",
    "Read(~/.config/**)",
  ]) {
    assert.ok(denied.has(rule), `--disallowedTools has ${rule}`);
  }
});

test("main's project settings, hooks, and MCP servers don't load", () => {
  assert.match(job("review"), /^\s+--setting-sources user$/m);
});

test("Claude Code scrubs secrets from the environment of Claude's commands", () => {
  assert.match(job("review"), /^\s+CLAUDE_CODE_SUBPROCESS_ENV_SCRUB: "1"$/m);
});

test("Claude's tool output stays out of the public log", () => {
  const review = job("review");
  assert.match(review, /^\s+show_full_output: "false"$/m);
  assert.match(review, /^\s+display_report: "false"$/m);
});

/** The post step's `run: |` script, dedented. */
function postScript() {
  const lines = job("post").split("\n");
  const start = lines.findIndex((line) => /^\s+run: \|$/.test(line));
  assert.ok(start >= 0, "post has a run: | step");
  const indent = lines[start].search(/\S/) + 2;
  const body = [];
  for (const line of lines.slice(start + 1)) {
    if (line.trim() !== "" && line.search(/\S/) < indent) break;
    body.push(line.slice(indent));
  }
  return body.join("\n");
}

/**
 * The post step's TOKEN_PATTERN. Prettier quotes it with ", and without a
 * backslash in it a quoted YAML string is taken as written.
 */
function tokenPattern() {
  const match = /^\s+TOKEN_PATTERN: (["'])([^"'\\]+)\1$/m.exec(job("post"));
  assert.ok(match, "post sets TOKEN_PATTERN to a quoted string without \\");
  return match[2];
}

/**
 * Runs the post step's script the way Actions does (`bash -e`), with `gh`
 * replaced by a stub that only records that it was called.
 */
function runPost(review) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-review-post-"));
  try {
    const bin = path.join(dir, "bin");
    fs.mkdirSync(bin);
    fs.writeFileSync(path.join(bin, "gh"), '#!/bin/sh\ntouch "$POSTED"\n', {
      mode: 0o755,
    });
    const posted = path.join(dir, "posted");
    const result = spawnSync("bash", ["-e", "-c", postScript()], {
      cwd: dir,
      encoding: "utf8",
      env: {
        PATH: `${bin}${path.delimiter}${process.env.PATH}`,
        POSTED: posted,
        GH_REPO: "example/example",
        PR: "1",
        SHA: "0".repeat(40),
        TOKEN_PATTERN: tokenPattern(),
        OUTPUT: JSON.stringify({ review }),
      },
    });
    assert.equal(result.error, undefined, "bash ran");
    return {
      status: result.status,
      output: `${result.stdout}${result.stderr}`,
      posted: fs.existsSync(posted),
    };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const ALNUM = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

/** `n` random characters from `alphabet`. */
function random(n, alphabet = ALNUM) {
  return Array.from(randomBytes(n), (b) => alphabet[b % alphabet.length]).join(
    "",
  );
}

const ORDINARY_REVIEW = [
  "Adds two gitleaks rules. Mostly sound.",
  "",
  "### Risk",
  "- **should fix** `.gitleaks.toml:12`: the rule for `sk-ant-oat01-` tokens misses `sk-ant-ort01-` ones.",
  "- **nit** `README.md:40`: the default rules already catch `ghp_` and `github_pat_` tokens.",
  "- Checked against commit 8902de9b1c4e7f00a1b2c3d4e5f6a7b8c9d0e1f2.",
].join("\n");

test("post posts an ordinary review, even one that names token prefixes", () => {
  const run = runPost(ORDINARY_REVIEW);
  assert.equal(run.status, 0, run.output);
  assert.ok(run.posted, "gh pr review ran");
});

test("post refuses an empty review", () => {
  const run = runPost("");
  assert.notEqual(run.status, 0);
  assert.ok(!run.posted, "gh pr review didn't run");
});

test("post refuses a review that contains a token, and doesn't print it", () => {
  const word = `${ALNUM}_-`;
  const fakes = {
    "an Anthropic API key": `sk-ant-api03-${random(93, word)}AA`,
    "an Anthropic OAuth token": `sk-ant-oat01-${random(80, word)}`,
    "a GitHub Actions token": `ghs_${random(36)}`,
    "a GitHub classic PAT": `ghp_${random(36)}`,
    "a GitHub OAuth token": `gho_${random(36)}`,
    "a GitHub user-to-server token": `ghu_${random(36)}`,
    "a GitHub refresh token": `ghr_${random(36)}`,
    "a GitHub fine-grained PAT": `github_pat_${random(22)}_${random(59)}`,
  };
  for (const [kind, fake] of Object.entries(fakes)) {
    for (const review of [
      `${ORDINARY_REVIEW}\n- The log shows \`${fake}\`.`,
      `${fake}\n${ORDINARY_REVIEW}`,
    ]) {
      const run = runPost(review);
      assert.ok(run.status !== 0, `post refuses a review with ${kind}`);
      assert.ok(!run.posted, `gh pr review didn't run for ${kind}`);
      assert.ok(
        !run.output.includes(fake),
        `post's output doesn't contain ${kind}`,
      );
    }
  }
});
