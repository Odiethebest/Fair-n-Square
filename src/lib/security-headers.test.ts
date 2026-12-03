import { describe, expect, it } from "vitest";
import { securityHeaders, type HeaderEntry } from "@/lib/security-headers";

const PRODUCTION = {
  dev: false,
  clerkFrontendApi: "example-1.clerk.accounts.dev",
};

function cspValue(headers: HeaderEntry[]): string {
  return (
    headers.find((header) => header.key === "Content-Security-Policy")?.value ??
    ""
  );
}

/** Parses a policy into directive name → sources. */
function directivesOf(headers: HeaderEntry[]): Map<string, string[]> {
  const directives = new Map<string, string[]>();
  for (const part of cspValue(headers).split(";")) {
    const [name, ...sources] = part.trim().split(/\s+/);
    if (name) directives.set(name, sources);
  }
  return directives;
}

describe("securityHeaders (AC1)", () => {
  const headers = securityHeaders(PRODUCTION);
  const directives = directivesOf(headers);

  it("sends exactly one enforced Content-Security-Policy header", () => {
    expect(
      headers.filter((header) => header.key === "Content-Security-Policy"),
    ).toHaveLength(1);
    expect(
      headers.filter(
        (header) => header.key === "Content-Security-Policy-Report-Only",
      ),
    ).toHaveLength(0);
  });

  it("forbids every site from framing the app", () => {
    expect(directives.get("frame-ancestors")).toEqual(["'none'"]);
  });

  it("sends Referrer-Policy: strict-origin-when-cross-origin", () => {
    expect(headers).toContainEqual({
      key: "Referrer-Policy",
      value: "strict-origin-when-cross-origin",
    });
  });

  it.each([
    ["default-src", ["'self'"]],
    ["style-src", ["'self'", "'unsafe-inline'"]],
    ["font-src", ["'self'"]],
    ["object-src", ["'none'"]],
    ["base-uri", ["'self'"]],
    ["form-action", ["'self'"]],
  ])("sets %s to exactly %j", (name, sources) => {
    expect(directives.get(name)).toEqual(sources);
  });

  it("allows same-origin and inline scripts", () => {
    expect(directives.get("script-src")).toEqual(
      expect.arrayContaining(["'self'", "'unsafe-inline'"]),
    );
  });

  it("allows same-origin, blob:, and data: images", () => {
    expect(directives.get("img-src")).toEqual(
      expect.arrayContaining(["'self'", "blob:", "data:"]),
    );
  });

  it("allows same-origin connections", () => {
    expect(directives.get("connect-src")).toEqual(
      expect.arrayContaining(["'self'"]),
    );
  });

  it("does not upgrade insecure requests", () => {
    expect(directives.has("upgrade-insecure-requests")).toBe(false);
  });
});

const DEV = { ...PRODUCTION, dev: true };

/** Like directivesOf, with each directive's sources sorted. */
function sortedDirectivesOf(headers: HeaderEntry[]): Map<string, string[]> {
  return new Map(
    [...directivesOf(headers)].map(([name, sources]) => [
      name,
      [...sources].sort(),
    ]),
  );
}

describe("securityHeaders in dev and production (AC3)", () => {
  it("allows 'unsafe-eval' in script-src in dev", () => {
    expect(directivesOf(securityHeaders(DEV)).get("script-src")).toContain(
      "'unsafe-eval'",
    );
  });

  it("has no 'unsafe-eval' in any production directive", () => {
    const sources = [
      ...directivesOf(securityHeaders(PRODUCTION)).values(),
    ].flat();
    expect(sources).not.toContain("'unsafe-eval'");
  });

  it("differs from production only by 'unsafe-eval' in script-src", () => {
    const production = sortedDirectivesOf(securityHeaders(PRODUCTION));
    const expected = new Map(production);
    expected.set(
      "script-src",
      [...(production.get("script-src") ?? []), "'unsafe-eval'"].sort(),
    );
    expect(sortedDirectivesOf(securityHeaders(DEV))).toEqual(expected);
  });
});
