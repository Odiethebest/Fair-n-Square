import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";
import {
  clerkFrontendApiFromPublishableKey,
  securityHeaders,
} from "./src/lib/security-headers";

export default function nextConfig(phase: string): NextConfig {
  return {
    // CLAUDE.md already points agents to node_modules/next/dist/docs/, so next dev
    // doesn't need to write AGENTS.md.
    agentRules: false,
    turbopack: {
      rules: {
        "*.css": {
          loaders: ["@tailwindcss/turbopack"],
          as: "*.css",
        },
      },
    },
    // Evaluated by `next dev` and `next build` (the production policy is fixed
    // at build time). Reading the key here, not at the top level, keeps
    // `next typegen` from needing it.
    async headers() {
      const clerkFrontendApi = clerkFrontendApiFromPublishableKey(
        process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
      );
      if (clerkFrontendApi === null) {
        throw new Error(
          "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY is missing or malformed. The Content-Security-Policy needs Clerk's Frontend API host from it.",
        );
      }
      return [
        {
          source: "/(.*)",
          headers: securityHeaders({
            dev: phase === PHASE_DEVELOPMENT_SERVER,
            clerkFrontendApi,
          }),
        },
      ];
    },
  };
}
