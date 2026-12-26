import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { MetadataRoute } from "next";
import { guides } from "@/lib/data/guides";
import { isSampleProject, projects } from "@/lib/data/projects";
import { servicePages } from "@/lib/data/service-pages";
import { SITE_URL } from "@/lib/site-url";

export const dynamic = "force-static";

/** When an editor last saved something. Written by scripts/pull-content.mjs; missing in local builds. */
function lastSaved(): string | undefined {
  const file = join(process.cwd(), "public", "content-version.json");
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as { updatedAt?: string }).updatedAt : undefined;
}

/** Every public page, so search engines find the project pages as well as the home page. Follows the dashboard. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, lastModified: lastSaved(), changeFrequency: "monthly", priority: 1 },
    ...servicePages.map((page) => ({ url: `${SITE_URL}/services/${page.slug}/`, changeFrequency: "monthly" as const, priority: 0.9 })),
    ...guides.map((guide) => ({ url: `${SITE_URL}/guides/${guide.slug}/`, lastModified: guide.checked, changeFrequency: "monthly" as const, priority: 0.8 })),
    { url: `${SITE_URL}/projects/`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/privacy/`, changeFrequency: "yearly", priority: 0.1 },
    ...projects.filter((project) => !isSampleProject(project)).map((project) => ({ url: `${SITE_URL}/projects/${project.slug}/`, changeFrequency: "yearly" as const, priority: 0.6 })),
  ];
}
