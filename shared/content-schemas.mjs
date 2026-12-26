// Single source of truth for content shape. Used by the site build validator AND the backend API.
import { z } from "zod";

export const str = z.string().trim().min(1);
export const url = z.string().min(1).refine((v) => /^(https?:\/\/|\/)/.test(v), "must be an http(s) URL or a /path");

// A social profile address: left empty to hide that icon in the site footer.
const optionalUrl = z.string().default("").refine((v) => v === "" || /^https:\/\//.test(v), "must be empty or an https:// URL");

const list = (item) => z.object({ items: z.array(item).min(1) });

export const contentSchemas = {
  projects: list(
    z.object({
      id: z.number().int().positive(),
      // Hidden projects stay in the dashboard and never reach the website.
      hidden: z.boolean().optional(),
      title: str, category: str, location: str, area: str, timeline: str, year: str,
      image: url, description: str,
      gallery: z.array(url).optional(),
      // Optional detail for the project's own page. Anything left empty is simply not shown.
      overview: z.string().optional(),
      client: z.string().optional(),
      contractType: z.string().optional(),
      teamSize: z.string().optional(),
      scope: z.array(str).optional(),
      challenge: z.string().optional(),
      result: z.string().optional(),
      quote: z.string().optional(),
      quoteBy: z.string().optional(),
      milestones: z.array(z.object({ title: str, date: z.string().optional(), detail: z.string().optional() })).optional(),
    }),
  ).refine((v) => new Set(v.items.map((p) => p.id)).size === v.items.length, {
    message: "duplicate project id(s): every project needs a unique ID",
    path: ["items"],
  }).refine((v) => v.items.some((p) => !p.hidden), {
    message: "At least one project must stay visible on the website.",
    path: ["items"],
  }),
  services: list(
    z.object({
      title: str, description: str,
      icon: z.enum(["building", "home", "factory", "renovation", "design", "shield"]),
    }),
  ),
  testimonials: list(z.object({ quote: str, name: str, role: str, avatar: url })),
  stats: list(
    z.object({
      target: z.number().nonnegative(), suffix: z.string().optional(), label: str,
      icon: z.enum(["building", "office", "smile", "team", "check"]),
    }),
  ),
  process: list(
    z.object({
      title: str, description: str,
      icon: z.enum(["chat", "pencil", "clipboard", "building", "key"]),
    }),
  ),
  faq: list(z.object({ question: str, answer: str })),
  settings: z.object({
    company: z.object({
      name: str, tagline: str, address: z.array(str).min(1), phone: str, phoneHref: z.string().startsWith("tel:"),
      email: z.string().email(), hours: str, copyright: str,
    }),
    seo: z.object({ title: str, description: str }),
    hero: z.object({ eyebrow: str, titleLine1: str, titleLine2: str, body: str, poster: url }),
    about: z.object({
      eyebrow: str, headingLine1: str, headingLine2Prefix: str, headingLine2Highlight: str,
      body: str, image: url, imageAlt: str,
    }),
    cta: z.object({
      headingPrefix: str, headingHighlight: str, headingSuffix: str, body: str, button: str,
      image: url, imageAlt: str,
    }),
    footer: z.object({
      blurb: str,
      // `.default(...)` keeps content saved before these fields existed valid (for example a database copy).
      social: z.object({ facebook: optionalUrl, instagram: optionalUrl, linkedin: optionalUrl, youtube: optionalUrl })
        .default({ facebook: "", instagram: "", linkedin: "", youtube: "" }),
    }),
    // Reviews copied from the Google Business Profile by the owner. The section is hidden while `items` is empty.
    googleReviews: z.object({
      profileUrl: optionalUrl,
      rating: z.number().min(0).max(5),
      count: z.number().int().min(0),
      items: z.array(
        z.object({ author: str, rating: z.number().int().min(1).max(5), text: str, when: z.string().default("") }),
      ),
    }).default({ profileUrl: "", rating: 0, count: 0, items: [] }),
    forms: z.object({
      endpoint: z.string().default("").refine((v) => v === "" || /^https:\/\//.test(v), "must be empty or an https:// URL"),
      accessKey: z.string().default(""),
      notifyEmail: z.string().email(),
    }),
    // Visitor tracking. Each tool stays off while its ID is empty. The strict patterns keep anything but an ID out of the page.
    tracking: z.object({
      clarityId: z.string().trim().default("").refine((v) => /^[a-z0-9]{0,20}$/.test(v), "must be empty or the short project ID from Clarity (small letters and numbers), not the whole code"),
      metaPixelId: z.string().trim().default("").refine((v) => v === "" || /^\d{10,20}$/.test(v), "must be empty or the Pixel ID from Meta Events Manager (numbers only), not the whole code"),
    }).default({ clarityId: "", metaPixelId: "" }),
  }),
};

