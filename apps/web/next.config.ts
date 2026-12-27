import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@verse/shared-types"],
  images: {
    unoptimized: true,
  },
  webpack: (config) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      konva$: require.resolve("konva/lib/index.js"),
    };
    return config;
  },
};

export default nextConfig;
