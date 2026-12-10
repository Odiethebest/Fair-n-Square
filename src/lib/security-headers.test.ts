import { describe, expect, it } from "vitest";
import {
  clerkFrontendApiFromPublishableKey,
  securityHeaders,
  type HeaderEntry,
} from "@/lib/security-headers";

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

describe("securityHeaders Clerk allowances (AC2)", () => {
  it.each(["example-1.clerk.accounts.dev", "clerk.example.com"])(
    "allows scripts from and connections to the Frontend API host %s",
    (clerkFrontendApi) => {
      const directives = directivesOf(
        securityHeaders({ dev: false, clerkFrontendApi }),
      );
      expect(directives.get("script-src")).toContain(
        `https://${clerkFrontendApi}`,
      );
      expect(directives.get("connect-src")).toContain(
        `https://${clerkFrontendApi}`,
      );
    },
  );

  it("allows connections to Clerk telemetry", () => {
    expect(
      directivesOf(securityHeaders(PRODUCTION)).get("connect-src"),
    ).toEqual(
      expect.arrayContaining([
        "https://clerk-telemetry.com",
        "https://*.clerk-telemetry.com",
      ]),
    );
  });

  it("allows Clerk avatar images", () => {
    expect(directivesOf(securityHeaders(PRODUCTION)).get("img-src")).toContain(
      "https://img.clerk.com",
    );
  });

  it("allows same-origin and blob: workers", () => {
    expect(directivesOf(securityHeaders(PRODUCTION)).get("worker-src")).toEqual(
      ["'self'", "blob:"],
    );
  });

  it("leaves out Clerk's optional Stripe, Google Maps, and Turnstile origins", () => {
    const sources = [
      ...directivesOf(securityHeaders(PRODUCTION)).values(),
    ].flat();
    expect(
      sources.filter((source) => /stripe|googleapis|cloudflare/.test(source)),
    ).toEqual([]);
  });
});

const CLERK_PROTECT_SCRIPT_HOST = "https://cdn.protect.clerk.com";
const CLERK_PROTECT_CLIENT_HOSTS = "https://*.client.protect.clerk.com:*";

/** A CSP source's host: "https://*.client.protect.clerk.com:*" → "*.client.protect.clerk.com". */
function hostOf(source: string): string {
  return source.replace(/^[a-z][a-z0-9+.-]*:\/\//, "").split(/[:/]/)[0];
}

/** Whether a CSP source's host is protect.clerk.com or one of its subdomains. */
function isProtectSource(source: string): boolean {
  const host = hostOf(source);
  return host === "protect.clerk.com" || host.endsWith(".protect.clerk.com");
}

/** Each directive's protect.clerk.com sources, for directives that have any. */
function protectSourcesOf(headers: HeaderEntry[]): Map<string, string[]> {
  return new Map(
    [...directivesOf(headers)]
      .map(([name, sources]): [string, string[]] => [
        name,
        sources.filter(isProtectSource),
      ])
      .filter(([, sources]) => sources.length > 0),
  );
}

describe("securityHeaders Clerk Protect (#82)", () => {
  it.each([
    ["production", PRODUCTION],
    ["dev", DEV],
  ])(
    "allows Clerk Protect's script host in script-src in %s",
    (_label, options) => {
      expect(
        directivesOf(securityHeaders(options)).get("script-src"),
      ).toContain(CLERK_PROTECT_SCRIPT_HOST);
    },
  );

  it.each([
    ["production", PRODUCTION],
    ["dev", DEV],
  ])(
    "allows connections to Clerk Protect's per-client hosts on any port in %s",
    (_label, options) => {
      expect(
        directivesOf(securityHeaders(options)).get("connect-src"),
      ).toContain(CLERK_PROTECT_CLIENT_HOSTS);
    },
  );

  it.each([
    ["production", PRODUCTION],
    ["dev", DEV],
  ])(
    "allows protect.clerk.com only as the script host and the client hosts in %s",
    (_label, options) => {
      expect(protectSourcesOf(securityHeaders(options))).toEqual(
        new Map([
          ["script-src", [CLERK_PROTECT_SCRIPT_HOST]],
          ["connect-src", [CLERK_PROTECT_CLIENT_HOSTS]],
        ]),
      );
    },
  );
});

describe("clerkFrontendApiFromPublishableKey (AC2)", () => {
  it.each([
    ["pk_test_", "example-1.clerk.accounts.dev"],
    ["pk_live_", "clerk.example.com"],
  ])("decodes a %s key to its host %s", (prefix, host) => {
    expect(clerkFrontendApiFromPublishableKey(prefix + btoa(`${host}$`))).toBe(
      host,
    );
  });

  it.each([
    ["undefined", undefined],
    ["an empty key", ""],
    ["the .env.example placeholder", "pk_test_replace_me"],
    ["a secret key", "sk_test_" + btoa("example-1.clerk.accounts.dev$")],
    ["no trailing $", "pk_test_" + btoa("example-1.clerk.accounts.dev")],
    ["a space in the host", "pk_test_" + btoa("example 1.clerk.com$")],
    ["a ; in the host", "pk_test_" + btoa("evil.com; script-src *$")],
    ["a quote in the host", "pk_test_" + btoa("evil.com'$")],
  ])("returns null for %s", (_label, key) => {
    expect(clerkFrontendApiFromPublishableKey(key)).toBeNull();
  });
});
