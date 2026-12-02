import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: [
    "@lifeos/ui-tokens",
    "@lifeos/types",
    "@lifeos/schemas",
    "@lifeos/shared",
    "@lifeos/api-client",
  ],
};

export default nextConfig;
