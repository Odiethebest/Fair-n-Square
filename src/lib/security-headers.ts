export type HeaderEntry = { key: string; value: string };

export type SecurityHeaderOptions = {
  /** True only when `next dev` loads the config. */
  dev: boolean;
  /** Clerk Frontend API host, e.g. "example-1.clerk.accounts.dev". */
  clerkFrontendApi: string;
};

const BASELINE_DIRECTIVES: ReadonlyArray<
  readonly [name: string, sources: readonly string[]]
> = [
  ["default-src", ["'self'"]],
  // Next.js inlines its bootstrap and RSC payload scripts, and React and Clerk
  // inject styles, so a policy without nonces needs 'unsafe-inline' for both.
  ["script-src", ["'self'", "'unsafe-inline'"]],
  ["style-src", ["'self'", "'unsafe-inline'"]],
  ["img-src", ["'self'", "blob:", "data:"]],
  ["font-src", ["'self'"]],
  ["connect-src", ["'self'"]],
  ["object-src", ["'none'"]],
  ["base-uri", ["'self'"]],
  ["form-action", ["'self'"]],
  // No site may frame the app (clickjacking). Supersedes X-Frame-Options.
  ["frame-ancestors", ["'none'"]],
];

export function securityHeaders({ dev }: SecurityHeaderOptions): HeaderEntry[] {
  const policy = BASELINE_DIRECTIVES.map(([name, sources]) => {
    // React's development build uses eval for debugging (server error stacks
    // in the browser); production never needs it.
    const devOnly = dev && name === "script-src" ? ["'unsafe-eval'"] : [];
    return [name, ...sources, ...devOnly].join(" ");
  }).join("; ");
  return [
    { key: "Content-Security-Policy", value: policy },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  ];
}

export function clerkFrontendApiFromPublishableKey(
  key: string | undefined,
): string | null {
  void key;
  return null;
}
