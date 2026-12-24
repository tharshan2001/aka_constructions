import type { MetadataRoute } from "next";
import { projects } from "@/lib/data/projects";
import { SITE_URL } from "@/lib/site-url";

export const dynamic = "force-static";

/** Every public page, so search engines find the project pages as well as the home page. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, changeFrequency: "monthly", priority: 1 },
    { url: `${SITE_URL}/projects/`, changeFrequency: "monthly", priority: 0.7 },
    ...projects.map((project) => ({ url: `${SITE_URL}/projects/${project.slug}/`, changeFrequency: "yearly" as const, priority: 0.6 })),
  ];
}
