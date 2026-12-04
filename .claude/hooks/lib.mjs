// Shared helpers for the Claude Code hooks in this folder.
// Built-in Node modules only: the hooks must run before `npm install`.
// The hooks are workflow guardrails, not a security boundary.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

/**
 * Folders whose tracked files Claude must not edit. `rule` is quoted in the
 * block message. `except` lists files in the folder that stay editable.
 */
export const PROTECTED_RULES = [
  {
    prefix: "prisma/migrations/",
    rule: "Don't edit a migration that is already in git; create a new one with `npm run db:migrate -- --name <name>` (docs/claude/do-dont.md).",
    except: [],
  },
  {
    prefix: "docs/hw5/sessions/",
    rule: "Session exports are evidence: never edit or reformat them (CLAUDE.md, Workflow).",
    except: [],
  },
  {
    prefix: "docs/hw4/sessions/",
    rule: "Session exports are evidence: never edit or reformat them (CLAUDE.md, Workflow).",
    except: [],
  },
  {
    prefix: "docs/sessions/",
    rule: "Session exports are evidence: never edit or reformat them (CLAUDE.md, Workflow).",
    except: [],
  },
  {
    prefix: "docs/plans/",
    rule: "Plans are evidence: never edit a committed plan; write a new one instead (CLAUDE.md, Lessons learned 2026-11-19).",
    except: ["docs/plans/README.md"],
  },
];

function pathApi(platform) {
  return platform === "win32" ? path.win32 : path.posix;
}

/** Case-folds a project-relative path the way the platform's file system does. */
function caseKey(rel, platform) {
  return platform === "win32" ? rel.toLowerCase() : rel;
}

/**
 * Pure: turns a path from a tool call into a project-relative path with `/`
 * separators. Returns null for a path outside `root`, for `root` itself, and
 * for input that isn't a usable path. `key` is the case-folded form used for
 * matching (lower case on win32).
 */
export function relativeProjectPath(
  filePath,
  root,
  cwd = root,
  platform = process.platform,
) {
  if (typeof filePath !== "string" || filePath.trim() === "") return null;
  if (filePath.includes("\0")) return null;
  const p = pathApi(platform);
  const abs = p.resolve(typeof cwd === "string" ? cwd : root, filePath);
  // path.win32.relative compares case-insensitively, so f:\ and F:\ match.
  let rel = p.relative(root, abs);
  if (rel === "" || p.isAbsolute(rel)) return null;
  if (rel === ".." || rel.startsWith(`..${p.sep}`)) return null;
  if (platform === "win32") rel = rel.replaceAll("\\", "/");
  return { abs, rel, key: caseKey(rel, platform) };
}

/** Pure: the rule for any path under a protected folder, exceptions included. */
export function protectedArea(rel, platform = process.platform) {
  const key = caseKey(rel, platform);
  return (
    PROTECTED_RULES.find((r) => key.startsWith(caseKey(r.prefix, platform))) ??
    null
  );
}

/** Pure: the rule that forbids editing `rel` once it is tracked, or null. */
export function matchProtectedRule(rel, platform = process.platform) {
  const rule = protectedArea(rel, platform);
  if (!rule) return null;
  const key = caseKey(rel, platform);
  return rule.except.some((e) => caseKey(e, platform) === key) ? null : rule;
}

/** Reads the hook's JSON input from stdin; null if it isn't a JSON object. */
export async function readInput(stream = process.stdin) {
  let text = "";
  stream.setEncoding("utf8");
  for await (const chunk of stream) text += chunk;
  try {
    const value = JSON.parse(text);
    return value && typeof value === "object" && !Array.isArray(value)
      ? value
      : null;
  } catch {
    return null;
  }
}

/** Runs a program without a shell. Never throws. */
export function run(command, args, options = {}) {
  return spawnSync(command, args, {
    encoding: "utf8",
    windowsHide: true,
    ...options,
  });
}

function realpathOrSelf(p) {
  try {
    return fs.realpathSync.native(p);
  } catch {
    return p;
  }
}

/**
 * Resolves symlinks, 8.3 short names, and on Windows the on-disk letter case,
 * for the deepest part of `abs` that exists. The rest is appended unchanged.
 */
export function realpathDeepest(abs) {
  const tail = [];
  let current = abs;
  for (;;) {
    if (fs.existsSync(current)) {
      return path.join(realpathOrSelf(current), ...tail.reverse());
    }
    const parent = path.dirname(current);
    if (parent === current) return abs;
    tail.push(path.basename(current));
    current = parent;
  }
}

/**
 * The project root: CLAUDE_PROJECT_DIR, else the git top level of the
 * session's cwd, else the cwd. cwd alone isn't trusted, since it follows `cd`.
 */
export function projectRoot(input) {
  const fromEnv = process.env.CLAUDE_PROJECT_DIR;
  if (fromEnv && fs.existsSync(fromEnv)) return realpathOrSelf(fromEnv);
  const cwd =
    typeof input?.cwd === "string" && fs.existsSync(input.cwd)
      ? input.cwd
      : process.cwd();
  const top = run("git", ["rev-parse", "--show-toplevel"], { cwd });
  if (!top.error && top.status === 0 && top.stdout.trim() !== "") {
    return realpathOrSelf(path.resolve(top.stdout.trim()));
  }
  return realpathOrSelf(cwd);
}

/** Resolves a tool call's path against the real project root. */
export function resolveProjectPath(filePath, root, cwd) {
  if (typeof filePath !== "string" || filePath.trim() === "") return null;
  if (filePath.includes("\0")) return null;
  const base = typeof cwd === "string" && cwd !== "" ? cwd : root;
  const abs = realpathDeepest(path.resolve(base, filePath));
  return relativeProjectPath(abs, root, root, process.platform);
}

/**
 * Whether git tracks `rel` (it is in the index: committed or staged).
 * undefined when git can't answer (not installed, or not a repository).
 */
export function isTracked(rel, root) {
  const result = run(
    "git",
    ["--literal-pathspecs", "ls-files", "--error-unmatch", "--", rel],
    { cwd: root, stdio: ["ignore", "ignore", "ignore"] },
  );
  if (result.error) return undefined;
  if (result.status === 0) return true;
  if (result.status === 1) return false;
  return undefined;
}

/** Writes to stderr; the caller sets process.exitCode so output isn't cut off. */
export function note(message) {
  process.stderr.write(`${message}\n`);
}
