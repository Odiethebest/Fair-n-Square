import assert from "node:assert/strict";
import path from "node:path";
import { describe, test } from "node:test";

import {
  matchProtectedRule,
  protectedArea,
  relativeProjectPath,
} from "../lib.mjs";
import {
  envWithoutPath,
  git,
  makeRepo,
  makeTempDir,
  runHook,
  writeFile,
} from "./helpers.mjs";

const HOOK = "protect-evidence.mjs";

const TRACKED = {
  "docs/plans/old-plan.md": "# old plan\n",
  "docs/plans/README.md": "# Plans\n",
  "docs/hw5/sessions/2026-12-01-someone-run.md": "session\n",
  "docs/hw4/sessions/part1.md": "session\n",
  "docs/sessions/2026-12-02-someone-slug.md": "session\n",
  "prisma/migrations/20261119213730_create/migration.sql": "CREATE TABLE x;\n",
  "src/domain/a.ts": "export const a = 1;\n",
};

function edit(filePath) {
  return {
    hook_event_name: "PreToolUse",
    tool_name: "Edit",
    tool_input: { file_path: filePath, old_string: "a", new_string: "b" },
  };
}

function write(filePath) {
  return {
    hook_event_name: "PreToolUse",
    tool_name: "Write",
    tool_input: { file_path: filePath, content: "new\n" },
  };
}

function abs(root, rel) {
  return path.join(root, ...rel.split("/"));
}

describe("relativeProjectPath (pure)", () => {
  test("posix: absolute, relative, and dot-dot paths inside the root", () => {
    const root = "/home/u/my project";
    assert.equal(
      relativeProjectPath(
        "/home/u/my project/docs/plans/a.md",
        root,
        root,
        "linux",
      )?.rel,
      "docs/plans/a.md",
    );
    assert.equal(
      relativeProjectPath("docs/plans/a.md", root, root, "linux")?.rel,
      "docs/plans/a.md",
    );
    assert.equal(
      relativeProjectPath("../plans/a.md", root, `${root}/docs/sub`, "linux")
        ?.rel,
      "docs/plans/a.md",
    );
    assert.equal(
      relativeProjectPath("src/../docs/plans/a.md", root, root, "linux")?.rel,
      "docs/plans/a.md",
    );
  });

  test("posix: paths outside the root, the root itself, and bad input give null", () => {
    const root = "/home/u/proj";
    assert.equal(
      relativeProjectPath("/home/u/other/a.md", root, root, "linux"),
      null,
    );
    assert.equal(relativeProjectPath("../a.md", root, root, "linux"), null);
    assert.equal(relativeProjectPath(root, root, root, "linux"), null);
    assert.equal(relativeProjectPath("", root, root, "linux"), null);
    assert.equal(relativeProjectPath("   ", root, root, "linux"), null);
    assert.equal(relativeProjectPath("a\0b", root, root, "linux"), null);
    assert.equal(relativeProjectPath(42, root, root, "linux"), null);
  });

  test("posix: a folder named ..foo is inside the root", () => {
    assert.equal(
      relativeProjectPath("/p/..foo/a.md", "/p", "/p", "linux")?.rel,
      "..foo/a.md",
    );
  });

  test("posix: matching is case-sensitive and backslashes are not separators", () => {
    const root = "/p";
    assert.equal(
      relativeProjectPath("/p/Docs/Plans/a.md", root, root, "linux")?.key,
      "Docs/Plans/a.md",
    );
    assert.equal(
      relativeProjectPath("/p/docs\\plans\\a.md", root, root, "linux")?.rel,
      "docs\\plans\\a.md",
    );
  });

  test("win32: backslashes, forward slashes, and drive-letter case", () => {
    const root = "F:\\projects\\Fair n Square";
    for (const p of [
      "F:\\projects\\Fair n Square\\docs\\plans\\a.md",
      "f:\\projects\\fair n square\\docs\\plans\\a.md",
      "F:/projects/Fair n Square/docs/plans/a.md",
      "docs\\plans\\a.md",
      "src\\..\\docs\\plans\\a.md",
    ]) {
      const result = relativeProjectPath(p, root, root, "win32");
      assert.ok(result, p);
      assert.equal(result.rel.toLowerCase(), "docs/plans/a.md", p);
      assert.equal(result.key, "docs/plans/a.md", p);
    }
  });

  test("win32: another drive or a dot-dot escape gives null", () => {
    const root = "F:\\projects\\proj";
    assert.equal(
      relativeProjectPath("C:\\projects\\proj\\a.md", root, root, "win32"),
      null,
    );
    assert.equal(
      relativeProjectPath("..\\other\\a.md", root, root, "win32"),
      null,
    );
  });
});

describe("matchProtectedRule (pure)", () => {
  test("each protected folder has a named rule", () => {
    for (const rel of [
      "prisma/migrations/2026_x/migration.sql",
      "prisma/migrations/migration_lock.toml",
      "docs/hw5/sessions/a.md",
      "docs/hw4/sessions/a.md",
      "docs/sessions/a.md",
      "docs/plans/a.md",
    ]) {
      const rule = matchProtectedRule(rel, "linux");
      assert.ok(rule, rel);
      assert.match(rule.rule, /\S/);
      assert.ok(rel.startsWith(rule.prefix), rel);
    }
  });

  test("the plans index and unrelated paths are not protected", () => {
    for (const rel of [
      "docs/plans/README.md",
      "docs/plans",
      "docs/plansX/a.md",
      "docs/sessions-old/a.md",
      "docs/hw5/yunhong/README.md",
      "src/domain/a.ts",
      "prisma/schema.prisma",
    ]) {
      assert.equal(matchProtectedRule(rel, "linux"), null, rel);
    }
  });

  test("win32 matching ignores case; posix doesn't", () => {
    assert.ok(matchProtectedRule("Docs/Plans/a.md", "win32"));
    assert.equal(matchProtectedRule("docs/plans/readme.md", "win32"), null);
    assert.equal(matchProtectedRule("Docs/Plans/a.md", "linux"), null);
    assert.ok(matchProtectedRule("docs/plans/readme.md", "linux"));
  });

  test("protectedArea includes the plans index (for the formatter)", () => {
    assert.ok(protectedArea("docs/plans/README.md", "linux"));
    assert.equal(protectedArea("src/a.ts", "linux"), null);
  });
});

describe("protect-evidence hook", () => {
  test("blocks an Edit of a tracked file in each protected folder and names the rule", (t) => {
    const root = makeRepo(t, TRACKED);
    for (const rel of [
      "docs/plans/old-plan.md",
      "docs/hw5/sessions/2026-12-01-someone-run.md",
      "docs/hw4/sessions/part1.md",
      "docs/sessions/2026-12-02-someone-slug.md",
      "prisma/migrations/20261119213730_create/migration.sql",
    ]) {
      const result = runHook(HOOK, edit(abs(root, rel)), { projectDir: root });
      assert.equal(result.status, 2, rel);
      assert.match(
        result.stderr,
        /Blocked by \.claude\/hooks\/protect-evidence\.mjs/,
        rel,
      );
      assert.ok(result.stderr.includes(rel), rel);
      assert.match(result.stderr, /Rule: /, rel);
    }
  });

  test("blocks a Write that overwrites a tracked file", (t) => {
    const root = makeRepo(t, TRACKED);
    const result = runHook(HOOK, write(abs(root, "docs/plans/old-plan.md")), {
      projectDir: root,
    });
    assert.equal(result.status, 2);
    assert.match(result.stderr, /Plans are evidence/);
  });

  test("allows a Write of a new file in each protected folder", (t) => {
    const root = makeRepo(t, TRACKED);
    for (const rel of [
      "docs/plans/new-plan.md",
      "docs/hw5/sessions/new.md",
      "docs/hw4/sessions/new.md",
      "docs/sessions/new.md",
      "prisma/migrations/20261204000000_new/migration.sql",
    ]) {
      const result = runHook(HOOK, write(abs(root, rel)), { projectDir: root });
      assert.equal(result.status, 0, `${rel}: ${result.stderr}`);
    }
  });

  test("allows editing an untracked file on disk (a --create-only migration, a draft plan)", (t) => {
    const root = makeRepo(t, TRACKED);
    const migration = writeFile(
      root,
      "prisma/migrations/20261204000000_new/migration.sql",
      "x\n",
    );
    const draft = writeFile(root, "docs/plans/draft.md", "draft\n");
    assert.equal(
      runHook(HOOK, edit(migration), { projectDir: root }).status,
      0,
    );
    assert.equal(runHook(HOOK, edit(draft), { projectDir: root }).status, 0);
  });

  test("blocks a staged but uncommitted file: staged counts as tracked", (t) => {
    const root = makeRepo(t, TRACKED);
    writeFile(
      root,
      "prisma/migrations/20261204000000_new/migration.sql",
      "x\n",
    );
    git(root, "add", "prisma/migrations/20261204000000_new/migration.sql");
    const result = runHook(
      HOOK,
      edit(abs(root, "prisma/migrations/20261204000000_new/migration.sql")),
      { projectDir: root },
    );
    assert.equal(result.status, 2);
  });

  test("allows editing the plans index and files outside protected folders", (t) => {
    const root = makeRepo(t, TRACKED);
    for (const rel of ["docs/plans/README.md", "src/domain/a.ts"]) {
      assert.equal(
        runHook(HOOK, edit(abs(root, rel)), { projectDir: root }).status,
        0,
        rel,
      );
    }
  });

  test("normalizes relative and dot-dot paths before matching", (t) => {
    const root = makeRepo(t, TRACKED);
    for (const p of [
      "docs/plans/old-plan.md",
      "src/../docs/plans/old-plan.md",
    ]) {
      const result = runHook(
        HOOK,
        { ...edit(p), cwd: root },
        { projectDir: root },
      );
      assert.equal(result.status, 2, p);
    }
  });

  test(
    "win32: blocks backslash, forward-slash, and lower-case drive spellings",
    { skip: process.platform !== "win32" && "Windows-only path spellings" },
    (t) => {
      const root = makeRepo(t, TRACKED);
      const native = abs(root, "docs/plans/old-plan.md");
      for (const p of [
        native,
        native.replaceAll("\\", "/"),
        native[0].toLowerCase() + native.slice(1),
        native.toUpperCase(),
      ]) {
        const result = runHook(HOOK, edit(p), { projectDir: root });
        assert.equal(result.status, 2, p);
      }
    },
  );

  test("allows files outside the project", (t) => {
    const root = makeRepo(t, TRACKED);
    const other = makeTempDir(t, "fns other ");
    const outside = writeFile(other, "docs/plans/old-plan.md", "x\n");
    assert.equal(runHook(HOOK, edit(outside), { projectDir: root }).status, 0);
  });

  test("checks NotebookEdit's notebook_path", (t) => {
    const root = makeRepo(t, { ...TRACKED, "docs/plans/nb.ipynb": "{}\n" });
    const result = runHook(
      HOOK,
      {
        hook_event_name: "PreToolUse",
        tool_name: "NotebookEdit",
        tool_input: {
          notebook_path: abs(root, "docs/plans/nb.ipynb"),
          new_source: "x",
        },
      },
      { projectDir: root },
    );
    assert.equal(result.status, 2);
  });

  test("matches file names literally, so * is not a git pathspec glob", (t) => {
    const root = makeRepo(t, TRACKED);
    const result = runHook(HOOK, write(abs(root, "docs/plans/*.md")), {
      projectDir: root,
    });
    assert.equal(result.status, 0, result.stderr);
  });

  test("fails open on malformed or unexpected input", (t) => {
    const root = makeRepo(t, TRACKED);
    for (const input of [
      "",
      "not json",
      "[1,2]",
      "null",
      JSON.stringify({ tool_name: "Edit" }),
      JSON.stringify({ tool_name: "Edit", tool_input: { file_path: 7 } }),
      JSON.stringify({
        tool_name: "Edit",
        tool_input: "docs/plans/old-plan.md",
      }),
    ]) {
      const result = runHook(HOOK, input, { projectDir: root });
      assert.equal(result.status, 0, input);
    }
  });

  test("without git, falls back to blocking any file that exists on disk", (t) => {
    const root = makeRepo(t, TRACKED);
    const untracked = writeFile(root, "docs/plans/untracked.md", "x\n");
    const env = envWithoutPath();
    assert.equal(
      runHook(HOOK, edit(untracked), { projectDir: root, env }).status,
      2,
    );
    assert.equal(
      runHook(HOOK, write(abs(root, "docs/plans/brand-new.md")), {
        projectDir: root,
        env,
      }).status,
      0,
    );
  });

  test("outside a git repo, falls back to blocking any file that exists on disk", (t) => {
    const root = makeTempDir(t);
    const existing = writeFile(root, "docs/sessions/a.md", "x\n");
    assert.equal(runHook(HOOK, edit(existing), { projectDir: root }).status, 2);
    assert.equal(
      runHook(HOOK, write(abs(root, "docs/sessions/b.md")), {
        projectDir: root,
      }).status,
      0,
    );
  });

  test("without CLAUDE_PROJECT_DIR, finds the root from cwd with git", (t) => {
    const root = makeRepo(t, TRACKED);
    const sub = abs(root, "src/domain");
    const result = runHook(
      HOOK,
      { ...edit("../../docs/plans/old-plan.md"), cwd: sub },
      { projectDir: null, cwd: sub },
    );
    assert.equal(result.status, 2, result.stderr);
  });
});
