import type { NextConfig } from "next";

const repository = "aka_constructions";

const pagesConfig: NextConfig = {
  output: "export",
  basePath: `/${repository}`,
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
};

const nextConfig: NextConfig = {
  reactStrictMode: true,
  ...(process.env.GITHUB_PAGES === "true" ? pagesConfig : {}),
};

export default nextConfig;
