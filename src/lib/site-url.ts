/**
 * The public address of the website, without a trailing slash. Used for the sitemap and robots.txt.
 * The repository variable SITE_URL overrides it, for example if the domain changes.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://akabuilders.lk").replace(/\/$/, "");
