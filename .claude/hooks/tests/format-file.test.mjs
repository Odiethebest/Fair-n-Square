import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";

import {
  PRETTIER_BIN,
  makeRepo,
  makeTempDir,
  readFile,
  runHook,
  writeFile,
} from "./helpers.mjs";

const HOOK = "format-file.mjs";
const UGLY_TS = "const   a={b:1}\n";
const PRETTY_TS = "const a = { b: 1 };\n";
const UGLY_MD = "# Title\n*   item\n";
const PRETTY_MD = "# Title\n\n- item\n";

function post(tool, filePath) {
  return {
    hook_event_name: "PostToolUse",
    tool_name: tool,
    tool_input: { file_path: filePath },
    tool_response: { success: true },
  };
}

function run(root, input, extraEnv = {}) {
  return runHook(HOOK, input, {
    projectDir: root,
    extraEnv: { FNS_PRETTIER_BIN: PRETTIER_BIN, ...extraEnv },
  });
}

describe("format-file hook", () => {
  test("formats a TypeScript file after Write and a Markdown file after Edit", (t) => {
    const root = makeRepo(t);
    const ts = writeFile(root, "src/a.ts", UGLY_TS);
    const md = writeFile(root, "docs/notes.md", UGLY_MD);
    assert.equal(run(root, post("Write", ts)).status, 0);
    assert.equal(run(root, post("Edit", md)).status, 0);
    assert.equal(readFile(root, "src/a.ts"), PRETTY_TS);
    assert.equal(readFile(root, "docs/notes.md"), PRETTY_MD);
  });

  test("works on a relative path resolved against cwd", (t) => {
    const root = makeRepo(t);
    writeFile(root, "src/a.ts", UGLY_TS);
    assert.equal(
      run(root, { ...post("Edit", "src/a.ts"), cwd: root }).status,
      0,
    );
    assert.equal(readFile(root, "src/a.ts"), PRETTY_TS);
  });

  test(
    "win32: formats a path written with forward slashes and a lower-case drive",
    { skip: process.platform !== "win32" && "Windows-only path spellings" },
    (t) => {
      const root = makeRepo(t);
      const ts = writeFile(root, "src/a.ts", UGLY_TS);
      const spelled = (ts[0].toLowerCase() + ts.slice(1)).replaceAll("\\", "/");
      assert.equal(run(root, post("Write", spelled)).status, 0);
      assert.equal(readFile(root, "src/a.ts"), PRETTY_TS);
    },
  );

  test("never formats protected evidence, even without a .prettierignore", (t) => {
    const root = makeRepo(t);
    const rels = [
      "docs/plans/new-plan.md",
      "docs/plans/README.md",
      "docs/hw5/sessions/new.md",
      "docs/hw4/sessions/new.md",
      "docs/sessions/new.md",
      "prisma/migrations/20261204000000_new/notes.md",
    ];
    for (const rel of rels) {
      const file = writeFile(root, rel, UGLY_MD);
      assert.equal(run(root, post("Write", file)).status, 0, rel);
      assert.equal(readFile(root, rel), UGLY_MD, rel);
    }
  });

  test("respects the project's .prettierignore", (t) => {
    const root = makeRepo(t, { ".prettierignore": "generated/\n" });
    const file = writeFile(root, "generated/x.ts", UGLY_TS);
    assert.equal(run(root, post("Write", file)).status, 0);
    assert.equal(readFile(root, "generated/x.ts"), UGLY_TS);
  });

  test("leaves files Prettier doesn't support unchanged", (t) => {
    const root = makeRepo(t);
    const file = writeFile(root, "notes.xyz", "  odd   content\n");
    const result = run(root, post("Write", file));
    assert.equal(result.status, 0);
    assert.equal(result.stdout, "");
    assert.equal(readFile(root, "notes.xyz"), "  odd   content\n");
  });

  test("leaves files outside the project unchanged", (t) => {
    const root = makeRepo(t);
    const other = makeTempDir(t, "fns other ");
    const file = writeFile(other, "a.ts", UGLY_TS);
    assert.equal(run(root, post("Write", file)).status, 0);
    assert.equal(fs.readFileSync(file, "utf8"), UGLY_TS);
  });

  test("ignores a path that no longer exists", (t) => {
    const root = makeRepo(t);
    const result = run(root, post("Write", path.join(root, "src", "gone.ts")));
    assert.equal(result.status, 0);
    assert.equal(result.stdout, "");
  });

  test("tells Claude when Prettier can't parse the file, without blocking", (t) => {
    const root = makeRepo(t);
    const file = writeFile(root, "src/broken.ts", "const = = ;\n");
    const result = run(root, post("Write", file));
    assert.equal(result.status, 0);
    const output = JSON.parse(result.stdout);
    assert.equal(output.hookSpecificOutput.hookEventName, "PostToolUse");
    assert.match(
      output.hookSpecificOutput.additionalContext,
      /Prettier could not format src\/broken\.ts/,
    );
    assert.equal(readFile(root, "src/broken.ts"), "const = = ;\n");
  });

  test("skips quietly when Prettier isn't installed", (t) => {
    const root = makeRepo(t);
    const file = writeFile(root, "src/a.ts", UGLY_TS);
    const result = run(root, post("Write", file), {
      FNS_PRETTIER_BIN: path.join(
        root,
        "node_modules",
        "prettier",
        "bin",
        "prettier.cjs",
      ),
    });
    assert.equal(result.status, 0);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /Prettier is not installed/);
    assert.equal(readFile(root, "src/a.ts"), UGLY_TS);
  });

  test("without the override, looks for Prettier in the project's node_modules", (t) => {
    const root = makeRepo(t);
    const file = writeFile(root, "src/a.ts", UGLY_TS);
    const result = runHook(HOOK, post("Write", file), { projectDir: root });
    assert.equal(result.status, 0);
    assert.match(result.stderr, /Prettier is not installed/);
  });

  test("fails open on malformed or unexpected input", (t) => {
    const root = makeRepo(t);
    for (const input of [
      "",
      "{",
      "[]",
      JSON.stringify({ tool_input: { file_path: null } }),
    ]) {
      const result = run(root, input);
      assert.equal(result.status, 0, input);
      assert.equal(result.stdout, "", input);
    }
  });
});
