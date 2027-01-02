import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The repo already has its own AGENTS.md pointers; keep `next dev` from writing more.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
