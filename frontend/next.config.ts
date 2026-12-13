import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  devIndicators: false,
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
