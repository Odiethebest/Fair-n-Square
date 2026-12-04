export type HeaderEntry = { key: string; value: string };

export type SecurityHeaderOptions = {
  /** True only when `next dev` loads the config. */
  dev: boolean;
  /** Clerk Frontend API host, e.g. "example-1.clerk.accounts.dev". */
  clerkFrontendApi: string;
};

type Directive = readonly [name: string, sources: readonly string[]];

/**
 * The origins Clerk needs on our pages. Sign-in and sign-up run on Clerk's
 * hosted Account Portal, so Clerk's optional Stripe, Google Maps, and Turnstile
 * origins are left out.
 */
const CLERK_TELEMETRY = [
  "https://clerk-telemetry.com",
  "https://*.clerk-telemetry.com",
];
const CLERK_IMAGES = "https://img.clerk.com";
/**
 * Clerk Protect (abuse and fraud protection), #82. clerk-js adds the script
 * tags that the Frontend API's environment response lists; on 2026-12-04 that
 * list held a bootstrap.js from the script host below. That script then calls
 * a per-browser subdomain of client.protect.clerk.com on several ports (443,
 * 8443, 18443, 2082, and 992 in the browser check), so neither an exact host
 * nor a port list fits. Clerk's CSP guide allows `https://*.protect.clerk.com`
 * for scripts and `https://*.protect.clerk.com:*` for connections; only the
 * hosts seen in the browser are allowed here, and only where the browser needs them.
 * https://clerk.com/docs/guides/secure/best-practices/csp-headers
 */
const CLERK_PROTECT_SCRIPTS = "https://cdn.protect.clerk.com";
const CLERK_PROTECT_CONNECTIONS = "https://*.client.protect.clerk.com:*";

function directivesFor({
  dev,
  clerkFrontendApi,
}: SecurityHeaderOptions): Directive[] {
  // clerk-js and Clerk's UI bundle load from, and call, the Frontend API host.
  const clerk = `https://${clerkFrontendApi}`;
  return [
    ["default-src", ["'self'"]],
    // Next.js inlines its bootstrap and RSC payload scripts, and React and Clerk
    // inject styles, so a policy without nonces needs 'unsafe-inline' for both.
    // React's development build also uses eval for debugging (server error
    // stacks in the browser); production never needs it.
    [
      "script-src",
      [
        "'self'",
        "'unsafe-inline'",
        ...(dev ? ["'unsafe-eval'"] : []),
        clerk,
        CLERK_PROTECT_SCRIPTS,
      ],
    ],
    ["style-src", ["'self'", "'unsafe-inline'"]],
    ["img-src", ["'self'", "blob:", "data:", CLERK_IMAGES]],
    ["font-src", ["'self'"]],
    [
      "connect-src",
      ["'self'", clerk, ...CLERK_TELEMETRY, CLERK_PROTECT_CONNECTIONS],
    ],
    ["worker-src", ["'self'", "blob:"]],
    ["object-src", ["'none'"]],
    ["base-uri", ["'self'"]],
    ["form-action", ["'self'"]],
    // No site may frame the app (clickjacking). Supersedes X-Frame-Options.
    ["frame-ancestors", ["'none'"]],
  ];
}

export function securityHeaders(options: SecurityHeaderOptions): HeaderEntry[] {
  const policy = directivesFor(options)
    .map(([name, sources]) => [name, ...sources].join(" "))
    .join("; ");
  return [
    { key: "Content-Security-Policy", value: policy },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  ];
}

const PUBLISHABLE_KEY_PREFIX = /^pk_(?:test|live)_/;
const HOSTNAME = /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;

/**
 * Returns the Clerk Frontend API host encoded in a publishable key
 * (`pk_test_` or `pk_live_`, then base64 of `<host>$`), or null if the key is
 * missing or malformed. Only plain hostnames pass, so a bad key can't change
 * the policy's syntax.
 */
export function clerkFrontendApiFromPublishableKey(
  key: string | undefined,
): string | null {
  if (!key) return null;
  const prefix = PUBLISHABLE_KEY_PREFIX.exec(key);
  if (!prefix) return null;

  let decoded: string;
  try {
    decoded = atob(key.slice(prefix[0].length));
  } catch {
    return null; // not base64
  }
  if (!decoded.endsWith("$")) return null;

  const host = decoded.slice(0, -1);
  return HOSTNAME.test(host) ? host : null;
}
