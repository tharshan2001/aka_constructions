/**
 * The public address of the website, without a trailing slash. Used for the sitemap and robots.txt.
 * Set the repository variable SITE_URL (for example https://www.akaconst.com) once a custom domain is live.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://aka-construction.pages.dev").replace(/\/$/, "");
