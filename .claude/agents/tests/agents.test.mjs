// Checks the Claude Code sub-agent definitions in .claude/agents/ (#54).
// Run with `npm run test:hooks`, which CI runs too.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const AGENTS_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

/** Splits a sub-agent file into its flat `key: value` frontmatter and body. */
function readAgent(file) {
  const text = fs
    .readFileSync(path.join(AGENTS_DIR, file), "utf8")
    .replace(/\r\n/g, "\n");
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  assert.ok(match, `${file} starts with a --- frontmatter block`);
  const frontmatter = {};
  for (const line of match[1].split("\n")) {
    const kv = /^([A-Za-z]+):\s*(.*)$/.exec(line);
    assert.ok(kv, `${file}: frontmatter line is "key: value": ${line}`);
    frontmatter[kv[1]] = kv[2].trim();
  }
  return { frontmatter, body: match[2] };
}

const agentFiles = fs
  .readdirSync(AGENTS_DIR)
  .filter((name) => name.endsWith(".md"));

test("every agent file has a name matching its file and a description", () => {
  assert.ok(agentFiles.length > 0, "at least one agent is defined");
  for (const file of agentFiles) {
    const { frontmatter } = readAgent(file);
    assert.equal(frontmatter.name, path.basename(file, ".md"));
    assert.ok(
      (frontmatter.description ?? "").length >= 40,
      `${file} has a description that says when to use it`,
    );
  }
});

test("security-reviewer has only read-only tools", () => {
  const { frontmatter } = readAgent("security-reviewer.md");
  assert.ok(frontmatter.tools, "tools is set; omitting it inherits every tool");
  const tools = frontmatter.tools.split(",").map((tool) => tool.trim());
  const readOnly = new Set(["Read", "Grep", "Glob"]);
  for (const tool of tools) {
    assert.ok(readOnly.has(tool), `${tool} is not a read-only tool`);
  }
});

test("security-reviewer's frontmatter has no key that could widen its reach", () => {
  // mcpServers, hooks, permissionMode, skills, and the like would give it
  // more than the three read-only tools.
  const { frontmatter } = readAgent("security-reviewer.md");
  const allowed = new Set(["name", "description", "tools", "model"]);
  for (const key of Object.keys(frontmatter)) {
    assert.ok(allowed.has(key), `unexpected frontmatter key: ${key}`);
  }
});

test("security-reviewer says when to use it", () => {
  const { frontmatter } = readAgent("security-reviewer.md");
  assert.match(frontmatter.description, /\bUse it\b/);
  assert.match(frontmatter.description, /security/i);
});

test("security-reviewer covers every rule the issue lists", () => {
  const { body } = readAgent("security-reviewer.md");
  for (const needle of [
    "requireEventRole",
    "createEvent",
    "listMyEvents",
    "Zod",
    "dangerouslySetInnerHTML",
    "$queryRawUnsafe",
    "SSRF",
    "secrets",
    "NEXT_PUBLIC_",
    "RELEASED",
  ]) {
    assert.ok(body.includes(needle), `the prompt mentions ${needle}`);
  }
});

test("security-reviewer findings name the file and line, rule, and fix", () => {
  const { body } = readAgent("security-reviewer.md");
  assert.ok(body.includes("Where: <path>:<line>"));
  assert.ok(body.includes("Rule:"));
  assert.ok(body.includes("Fix:"));
  assert.ok(body.includes("No findings."), '"No findings" is a valid answer');
});

test("security-reviewer cites lines in the file, not in the diff file", () => {
  // The first real run (PR #89) cited the diff file's line numbers.
  const { body } = readAgent("security-reviewer.md");
  assert.ok(body.includes("never a line number in the diff file"));
});
