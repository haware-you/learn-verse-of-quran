import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Native/WASM database drivers must not be bundled.
  serverExternalPackages: ["postgres", "@electric-sql/pglite"],
};

export default nextConfig;
