import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@verse/shared-types"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
