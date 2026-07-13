import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Enables the lean, self-contained build Docker's multi-stage image copies in.
  output: "standalone",
};

export default nextConfig;
