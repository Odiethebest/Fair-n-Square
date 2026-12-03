import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
};

export default nextConfig;
