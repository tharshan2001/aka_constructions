import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-url";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    // The editing pages are private (and already marked noindex); keep crawlers away from them too.
    rules: { userAgent: "*", allow: "/", disallow: ["/manage", "/admin"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
