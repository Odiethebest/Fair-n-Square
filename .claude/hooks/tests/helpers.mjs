// Shared fixtures for the hook tests: temp git repos and a hook runner.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const HOOKS_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
export const REPO_ROOT = path.resolve(HOOKS_DIR, "..", "..");
export const PRETTIER_BIN = path.join(
  REPO_ROOT,
  "node_modules",
  "prettier",
  "bin",
  "prettier.cjs",
);

/** A temp directory whose name contains spaces, removed after the test. */
export function makeTempDir(t, prefix = "fns hooks ") {
  const dir = fs.realpathSync.native(
    fs.mkdtempSync(path.join(os.tmpdir(), prefix)),
  );
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

export function git(cwd, ...args) {
  const result = spawnSync(
    "git",
    [
      "-c",
      "user.name=Hook Test",
      "-c",
      "user.email=hook-test@example.invalid",
      "-c",
      "commit.gpgsign=false",
      "-c",
      "core.autocrlf=false",
      ...args,
    ],
    { cwd, encoding: "utf8" },
  );
  if (result.status !== 0) {
    throw new Error(`git ${args.join(" ")} failed: ${result.stderr}`);
  }
  return result.stdout;
}

export function writeFile(root, rel, content) {
  const abs = path.join(root, ...rel.split("/"));
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content);
  return abs;
}

export function readFile(root, rel) {
  return fs.readFileSync(path.join(root, ...rel.split("/")), "utf8");
}

/** A git repo with the given files committed. */
export function makeRepo(t, files = {}) {
  const root = makeTempDir(t);
  git(root, "init", "-q");
  for (const [rel, content] of Object.entries(files)) {
    writeFile(root, rel, content);
  }
  if (Object.keys(files).length > 0) {
    git(root, "add", "-A");
    git(root, "commit", "-q", "-m", "fixture");
  }
  return root;
}

/** process.env without anything that could leak in from a real session. */
function baseEnv() {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (key === "CLAUDE_PROJECT_DIR" || key.startsWith("FNS_")) {
      delete env[key];
    }
  }
  return env;
}

/** process.env with PATH emptied, so `git` and `npm` can't be found. */
export function envWithoutPath() {
  const env = baseEnv();
  for (const key of Object.keys(env)) {
    if (key.toLowerCase() === "path") delete env[key];
  }
  env.PATH = "";
  return env;
}

/**
 * Runs a hook script the way Claude Code does: JSON on stdin.
 * `input` may be a string (sent as-is) or a value (sent as JSON).
 * `projectDir: null` leaves CLAUDE_PROJECT_DIR unset.
 */
export function runHook(script, input, options = {}) {
  const { projectDir, cwd, env = baseEnv(), extraEnv = {} } = options;
  const childEnv = { ...env, ...extraEnv };
  if (projectDir !== null && projectDir !== undefined) {
    childEnv.CLAUDE_PROJECT_DIR = projectDir;
  }
  const result = spawnSync(process.execPath, [path.join(HOOKS_DIR, script)], {
    input: typeof input === "string" ? input : JSON.stringify(input),
    encoding: "utf8",
    cwd: cwd ?? projectDir ?? REPO_ROOT,
    env: childEnv,
    timeout: 60_000,
  });
  if (result.error) throw result.error;
  return result;
}
