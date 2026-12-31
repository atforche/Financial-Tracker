import type { NextConfig } from "next";
import path from "node:path";

/*
 * The image ships only the files the server needs, traced from the repository root so that shared code and the root
 * node_modules are included. The build fixes this configuration, so it reads no deployment settings: server actions
 * accept requests whose Origin matches the Host header, which the public proxy passes on unchanged.
 */
const nextConfig: NextConfig = {
  experimental: {
    /*
     * The container's file system is read-only, so pages rendered again at run time stay in memory rather than being
     * written back beside the build's prerendered pages, which the server still reads.
     */
    isrFlushToDisk: false,
  },
  output: "standalone",
  outputFileTracingRoot: path.join(import.meta.dirname, "../../.."),
  reactCompiler: true,
  typedRoutes: true,
};

export default nextConfig;
