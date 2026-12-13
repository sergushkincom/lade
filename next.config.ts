import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  // Folder index files, so /t/ is a real file on Pages even with the RSC payload beside it.
  trailingSlash: true,
  images: { unoptimized: true },
  allowedDevOrigins: ["127.0.0.1"],
  devIndicators: false,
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
