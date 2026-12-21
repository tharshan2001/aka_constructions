import type { NextConfig } from "next";

const repository = "aka_constructions";

// Two static-export targets (both produce ./out):
//   Cloudflare Pages (primary): STATIC_EXPORT=true   -> served from the site root, no base path
//   GitHub Pages (fallback):    GITHUB_PAGES=true    -> served under /aka_constructions
const githubPages = process.env.GITHUB_PAGES === "true";
const staticExport = githubPages || process.env.STATIC_EXPORT === "true";

const exportConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  ...(githubPages ? { basePath: `/${repository}` } : {}),
};

const nextConfig: NextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_BASE_PATH: githubPages ? `/${repository}` : "",
  },
  ...(staticExport ? exportConfig : {}),
};

export default nextConfig;
