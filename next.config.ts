import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A self-contained server bundle, so the app can be copied into a box and run with plain Node.
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
