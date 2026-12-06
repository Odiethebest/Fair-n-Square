// Checks what Claude can reach in the AI review workflow, and the steps around
// it (#110): the step that collects the PR for Claude, the check that keeps a
// token out of the review, and the step that posts it. Run with
// `npm run test:hooks`, which CI runs too. The step scripts run for real under
// `bash -e`, as in Actions, with `gh` replaced by a stub. Fake tokens are made
// at run time and never printed, so neither this file nor a failure message
// holds a string shaped like a secret.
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

/** One step's text, from its `- name:` line to the next step. */
function step(jobName, stepName) {
  const lines = job(jobName).split("\n");
  const start = lines.findIndex((line) =>
    new RegExp(`^\\s+- name: ${stepName}$`).test(line),
  );
  assert.ok(start >= 0, `${jobName} has a step named "${stepName}"`);
  const indent = lines[start].search(/\S/);
  const end = lines.findIndex(
    (line, i) => i > start && line.trim() !== "" && line.search(/\S/) <= indent,
  );
  return lines.slice(start, end < 0 ? undefined : end).join("\n");
}

/** A step's `run: |` script, dedented. */
function script(jobName, stepName) {
  const lines = step(jobName, stepName).split("\n");
  const start = lines.findIndex((line) => /^\s+run: \|$/.test(line));
  assert.ok(start >= 0, `"${stepName}" has a run: | script`);
  const indent = lines[start].search(/\S/) + 2;
  const body = [];
  for (const line of lines.slice(start + 1)) {
    if (line.trim() !== "" && line.search(/\S/) < indent) break;
    body.push(line.slice(indent));
  }
  return body.join("\n");
}

/** The rules in a `--flag "a,b,c"` line of the review's claude_args. */
function rules(flag) {
  const match = new RegExp(`^\\s+${flag} "([^"]*)"$`, "m").exec(job("review"));
  assert.ok(match, `claude_args has ${flag} "…"`);
  return match[1].split(",");
}

test("Claude gets only the Read tool, inside the checkout", () => {
  const review = job("review");
  assert.match(review, /^\s+--permission-mode default$/m);
  assert.match(review, /^\s+--tools Read$/m);
  assert.deepEqual(rules("--allowedTools"), ["Read(./**)"]);
});

test("deny rules repeat --tools and close the places that hold secrets", () => {
  const denied = new Set(rules("--disallowedTools"));
  for (const rule of [
    // In case --tools is ever dropped: no shell, no sub-agents, no edits,
    // no web.
    "Bash",
    "Monitor",
    "Task",
    "Edit",
    "Write",
    "NotebookEdit",
    "Skill",
    "WebFetch",
    "WebSearch",
    // The action writes the job's token into the origin URL in .git/config.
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

test("Claude Code scrubs secrets from the environment of any command", () => {
  assert.match(job("review"), /^\s+CLAUDE_CODE_SUBPROCESS_ENV_SCRUB: "1"$/m);
});

test("Claude's tool output stays out of the public log", () => {
  const review = job("review");
  assert.match(review, /^\s+show_full_output: "false"$/m);
  assert.match(review, /^\s+display_report: "false"$/m);
});

test("the PR is collected before Claude starts, and checked before post", () => {
  const review = job("review");
  const collect = review.indexOf("- name: Collect the PR for Claude");
  const claude = review.indexOf("uses: anthropics/claude-code-action@");
  const check = review.indexOf("- name: Check the review for tokens");
  assert.ok(collect >= 0 && claude > collect, "collect comes before Claude");
  assert.ok(check > claude, "the check comes after Claude");
  assert.match(
    review,
    /^\s+review: \$\{\{ steps\.check\.outputs\.review \}\}$/m,
  );
});

/** A temp folder with a `bin/` for stubs; removed after `fn` returns. */
function withTempDir(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-review-"));
  try {
    fs.mkdirSync(path.join(dir, "bin"));
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** Runs a step script the way Actions does, with `dir/bin` first on PATH. */
function runScript(source, dir, cwd, env) {
  const result = spawnSync("bash", ["-e", "-c", source], {
    cwd,
    encoding: "utf8",
    env: {
      PATH: `${path.join(dir, "bin")}${path.delimiter}${process.env.PATH}`,
      ...env,
    },
  });
  assert.equal(result.error, undefined, "bash ran");
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

function writeStub(dir, name, body) {
  fs.writeFileSync(path.join(dir, "bin", name), `#!/bin/sh\n${body}\n`, {
    mode: 0o755,
  });
}

function git(cwd, ...args) {
  const result = spawnSync(
    "git",
    [
      "-c",
      "user.name=Test",
      "-c",
      "user.email=test@example.com",
      "-c",
      "commit.gpgsign=false",
      ...args,
    ],
    { cwd, encoding: "utf8" },
  );
  assert.equal(result.status, 0, `git ${args.join(" ")}: ${result.stderr}`);
}

/**
 * Runs the collect step in a temp repo with two commits (base, then head:
 * a.txt changed, src/gone.ts deleted, "docs/new file.md" added), against a
 * stub `gh` that answers `pr view` with `pr` and `issue view` for any number
 * but 9. With `tracked`, the head commit also tracks a file in .ai-review/.
 * Calls `check(run, out, has)` before the folder is removed.
 */
function collect(pr, check, { tracked = false } = {}) {
  withTempDir((dir) => {
    const repo = path.join(dir, "repo");
    fs.mkdirSync(path.join(repo, "src"), { recursive: true });
    fs.writeFileSync(path.join(repo, "a.txt"), "before\n");
    fs.writeFileSync(path.join(repo, "src", "gone.ts"), "export {};\n");
    git(repo, "init", "-q");
    git(repo, "add", ".");
    git(repo, "commit", "-q", "-m", "base");
    fs.writeFileSync(path.join(repo, "a.txt"), "after\n");
    fs.rmSync(path.join(repo, "src", "gone.ts"));
    fs.mkdirSync(path.join(repo, "docs"));
    fs.writeFileSync(path.join(repo, "docs", "new file.md"), "# New\n");
    if (tracked) {
      fs.mkdirSync(path.join(repo, ".ai-review"));
      fs.writeFileSync(path.join(repo, ".ai-review", "pr.json"), "{}\n");
    }
    git(repo, "add", "-A");
    git(repo, "commit", "-q", "-m", "head");

    const prJson = path.join(dir, "pr.json");
    fs.writeFileSync(prJson, JSON.stringify({ number: 1, ...pr }));
    writeStub(
      dir,
      "gh",
      [
        'case "$1 $2" in',
        '  "pr view") cat "$PR_JSON" ;;',
        '  "issue view") [ "$3" = 9 ] && exit 1; printf \'{"number":%s}\\n\' "$3" ;;',
        "  *) exit 2 ;;",
        "esac",
      ].join("\n"),
    );

    const run = runScript(
      script("review", "Collect the PR for Claude"),
      dir,
      repo,
      { PR: "1", PR_JSON: prJson },
    );
    const out = (file) =>
      fs.readFileSync(path.join(repo, ".ai-review", file), "utf8");
    const has = (file) => fs.existsSync(path.join(repo, ".ai-review", file));
    check(run, out, has);
  });
}

test("collect writes the PR, its issues, one patch per file, and the file list", () => {
  // The PR is linked to close #5 without naming it, and names #7 (twice)
  // and #9, which doesn't exist.
  const pr = {
    title: "fix: something (#7)",
    body: "See #9 and #7.",
    closingIssuesReferences: [{ number: 5 }],
  };
  collect(pr, (run, out, has) => {
    assert.equal(run.status, 0, run.output);
    assert.equal(JSON.parse(out("pr.json")).number, 1);
    assert.equal(out("issue-numbers.txt"), "5\n7\n9\n");
    assert.equal(JSON.parse(out("issue-5.json")).number, 5);
    assert.equal(JSON.parse(out("issue-7.json")).number, 7);
    assert.ok(!has("issue-9.json"), "a missing issue gets no file");
    assert.match(out("diff-stat.txt"), /a\.txt/);
    assert.match(out("diff/a.txt.patch"), /^\+after$/m);
    assert.match(out("diff/src/gone.ts.patch"), /^deleted file/m);
    assert.match(out("diff/docs/new file.md.patch"), /^\+# New$/m);
    assert.equal(out("files.txt"), "a.txt\ndocs/new file.md\n");
  });
});

test("collect keeps the closing issue first when the PR names more than 10", () => {
  const named = Array.from({ length: 12 }, (_, i) => `#${i + 1}`).join(" ");
  const pr = {
    title: "chore: many links",
    body: `Touches ${named}.`,
    closingIssuesReferences: [{ number: 105 }],
  };
  collect(pr, (run, out) => {
    assert.equal(run.status, 0, run.output);
    assert.equal(out("issue-numbers.txt"), "105\n1\n2\n3\n4\n5\n6\n7\n8\n9\n");
  });
});

test("collect refuses a PR that tracks files in .ai-review/", () => {
  const pr = { title: "x", body: "", closingIssuesReferences: [] };
  collect(
    pr,
    (run, out, has) => {
      assert.notEqual(run.status, 0);
      assert.ok(!has("issue-numbers.txt"), "the step stopped first");
    },
    { tracked: true },
  );
});

/** The check step's TOKEN_PATTERN. Prettier quotes it with ". */
function tokenPattern() {
  const match = /^\s+TOKEN_PATTERN: (["'])([^"'\\]+)\1$/m.exec(
    step("review", "Check the review for tokens"),
  );
  assert.ok(match, "check sets TOKEN_PATTERN to a quoted string without \\");
  return match[2];
}

/** The init message of a session that had only Read, as the action records it. */
const READ_ONLY_INIT = {
  type: "system",
  subtype: "init",
  tools: ["StructuredOutput", "Read"],
  mcp_servers: [],
};

/**
 * Runs the check step on an execution file with `init` and a result message
 * that carries `structuredOutput`; returns its status, output, and what it
 * wrote to GITHUB_OUTPUT.
 */
function runCheck(structuredOutput, init = READ_ONLY_INIT) {
  return withTempDir((dir) => {
    const executionFile = path.join(dir, "claude-execution-output.json");
    fs.writeFileSync(
      executionFile,
      JSON.stringify([
        init,
        { type: "assistant", message: { content: [] } },
        {
          type: "result",
          subtype: "success",
          structured_output: structuredOutput,
        },
      ]),
    );
    const githubOutput = path.join(dir, "github-output");
    fs.writeFileSync(githubOutput, "");
    const run = runScript(
      script("review", "Check the review for tokens"),
      dir,
      dir,
      {
        EXECUTION_FILE: executionFile,
        GITHUB_OUTPUT: githubOutput,
        TOKEN_PATTERN: tokenPattern(),
      },
    );
    return { ...run, githubOutput: fs.readFileSync(githubOutput, "utf8") };
  });
}

const ORDINARY_REVIEW = [
  "Adds two gitleaks rules. Mostly sound.",
  "",
  "### Risk",
  "- **should fix** `.gitleaks.toml:12`: the rule for `sk-ant-oat01-` tokens misses `sk-ant-ort01-` ones.",
  "- **nit** `README.md:40`: the default rules already catch `ghp_` and `github_pat_` tokens.",
  "- Checked against commit 8902de9b1c4e7f00a1b2c3d4e5f6a7b8c9d0e1f2.",
].join("\n");

test("check passes on an ordinary review, even one that names token prefixes", () => {
  const run = runCheck({ review: ORDINARY_REVIEW });
  assert.equal(run.status, 0, run.output);
  const line = /^review=(.*)$/.exec(run.githubOutput.trimEnd());
  assert.ok(line, "check writes one review= line");
  assert.equal(JSON.parse(line[1]).review, ORDINARY_REVIEW);
});

test("check refuses a review from a session that had more than Read", () => {
  for (const [what, init] of Object.entries({
    "a shell": {
      ...READ_ONLY_INIT,
      tools: ["Bash", "Read", "StructuredOutput"],
    },
    "an MCP tool": {
      ...READ_ONLY_INIT,
      tools: ["Read", "StructuredOutput", "mcp__github__get_file"],
    },
    "an MCP server": {
      ...READ_ONLY_INIT,
      mcp_servers: [{ name: "github", status: "connected" }],
    },
    "no init message": { type: "system", subtype: "other" },
  })) {
    const run = runCheck({ review: ORDINARY_REVIEW }, init);
    assert.notEqual(run.status, 0, `check refuses a session with ${what}`);
    assert.equal(run.githubOutput, "", `no job output with ${what}`);
  }
});

test("check fails when Claude returned no review", () => {
  const run = runCheck(null);
  assert.notEqual(run.status, 0);
  assert.equal(run.githubOutput, "");
});

const ALNUM = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

/** `n` random characters from `alphabet`. */
function random(n, alphabet = ALNUM) {
  return Array.from(randomBytes(n), (b) => alphabet[b % alphabet.length]).join(
    "",
  );
}

test("check refuses a review that contains a token, and doesn't print it", () => {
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
      const run = runCheck({ review });
      assert.ok(run.status !== 0, `check refuses a review with ${kind}`);
      assert.ok(run.githubOutput === "", `no job output for ${kind}`);
      assert.ok(
        !run.output.includes(fake),
        `check's output doesn't contain ${kind}`,
      );
    }
  }
});

/** Runs the post step with a stub `gh` that records that it was called. */
function runPost(output) {
  return withTempDir((dir) => {
    const posted = path.join(dir, "posted");
    writeStub(dir, "gh", 'touch "$POSTED"');
    const run = runScript(
      script("post", "Post the review on the PR"),
      dir,
      dir,
      {
        POSTED: posted,
        GH_REPO: "example/example",
        PR: "1",
        SHA: "0".repeat(40),
        OUTPUT: output,
      },
    );
    return { ...run, posted: fs.existsSync(posted) };
  });
}

test("post posts the review that check passed on", () => {
  const run = runPost(JSON.stringify({ review: ORDINARY_REVIEW }));
  assert.equal(run.status, 0, run.output);
  assert.ok(run.posted, "gh pr review ran");
});

test("post refuses an empty job output", () => {
  const run = runPost("");
  assert.notEqual(run.status, 0);
  assert.ok(!run.posted, "gh pr review didn't run");
});
