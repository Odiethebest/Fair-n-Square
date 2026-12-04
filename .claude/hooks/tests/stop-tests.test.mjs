import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  envWithoutPath,
  git,
  makeRepo,
  runHook,
  writeFile,
} from "./helpers.mjs";

const HOOK = "stop-tests.mjs";

// A project whose `npm test` passes or fails depending on FIXTURE_EXIT.
const PROJECT = {
  "package.json": JSON.stringify({
    name: "fixture",
    private: true,
    scripts: { test: "node fixture-test.mjs" },
  }),
  "fixture-test.mjs": [
    'const code = Number(process.env.FIXTURE_EXIT ?? "1");',
    'console.log("\\u001b[31mFIXTURE FAILURE MARKER\\u001b[39m");',
    "process.exit(code);",
    "",
  ].join("\n"),
  "src/a.ts": "export const a = 1;\n",
  "docs/notes.md": "notes\n",
};

const STOP = { hook_event_name: "Stop", stop_hook_active: false };

function run(root, input = STOP, { fail = true, env } = {}) {
  return runHook(HOOK, input, {
    projectDir: root,
    env,
    extraEnv: { FIXTURE_EXIT: fail ? "1" : "0" },
  });
}

function assertBlocked(result) {
  assert.equal(result.status, 0, result.stderr);
  const output = JSON.parse(result.stdout);
  assert.equal(output.decision, "block");
  assert.match(output.reason, /npm test failed/);
  assert.match(output.reason, /Fix the failure before stopping/);
  assert.match(output.reason, /FIXTURE FAILURE MARKER/);
  assert.doesNotMatch(output.reason, /\u001b/);
}

function assertNotBlocked(result) {
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, "");
}

describe("stop-tests hook", () => {
  test("blocks when an unstaged change under src/ makes npm test fail", (t) => {
    const root = makeRepo(t, PROJECT);
    writeFile(root, "src/a.ts", "export const a = 2;\n");
    assertBlocked(run(root));
  });

  test("blocks when a staged change under src/ makes npm test fail", (t) => {
    const root = makeRepo(t, PROJECT);
    writeFile(root, "src/a.ts", "export const a = 2;\n");
    git(root, "add", "src/a.ts");
    assertBlocked(run(root));
  });

  test("counts a new untracked file under src/ as a change", (t) => {
    const root = makeRepo(t, PROJECT);
    writeFile(root, "src/domain/new file.ts", "export const b = 1;\n");
    assertBlocked(run(root));
  });

  test("counts a deleted file under src/ as a change", (t) => {
    const root = makeRepo(t, PROJECT);
    git(root, "rm", "-q", "src/a.ts");
    assertBlocked(run(root));
  });

  test("doesn't block again when stop_hook_active is set", (t) => {
    const root = makeRepo(t, PROJECT);
    writeFile(root, "src/a.ts", "export const a = 2;\n");
    assertNotBlocked(run(root, { ...STOP, stop_hook_active: true }));
  });

  test("doesn't block when the tests pass", (t) => {
    const root = makeRepo(t, PROJECT);
    writeFile(root, "src/a.ts", "export const a = 2;\n");
    assertNotBlocked(run(root, STOP, { fail: false }));
  });

  test("doesn't run the tests when src/ is clean", (t) => {
    const root = makeRepo(t, PROJECT);
    assertNotBlocked(run(root));
  });

  test("ignores changes outside src/", (t) => {
    const root = makeRepo(t, PROJECT);
    writeFile(root, "docs/notes.md", "changed\n");
    writeFile(root, "srcfoo/x.ts", "x\n");
    assertNotBlocked(run(root));
  });

  test("blocks when npm test can't run (missing test script)", (t) => {
    const root = makeRepo(t, {
      ...PROJECT,
      "package.json": JSON.stringify({
        name: "fixture",
        private: true,
        scripts: {},
      }),
    });
    writeFile(root, "src/a.ts", "export const a = 2;\n");
    const result = run(root);
    const output = JSON.parse(result.stdout);
    assert.equal(output.decision, "block");
    assert.match(output.reason, /npm test failed/);
  });

  test("fails open without git", (t) => {
    const root = makeRepo(t, PROJECT);
    writeFile(root, "src/a.ts", "export const a = 2;\n");
    const result = run(root, STOP, { env: envWithoutPath() });
    assertNotBlocked(result);
    assert.match(result.stderr, /git/);
  });

  test("fails open on malformed or unexpected input", (t) => {
    const root = makeRepo(t, PROJECT);
    writeFile(root, "src/a.ts", "export const a = 2;\n");
    for (const input of ["", "not json", "[]", "null"]) {
      assertNotBlocked(run(root, input));
    }
  });

  test("treats any truthy stop_hook_active as set, to rule out a loop", (t) => {
    const root = makeRepo(t, PROJECT);
    writeFile(root, "src/a.ts", "export const a = 2;\n");
    for (const value of ["true", 1]) {
      assertNotBlocked(run(root, { ...STOP, stop_hook_active: value }));
    }
  });
});
