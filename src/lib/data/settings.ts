import { withBase } from "@/lib/asset";
import raw from "../../../content/settings.json";

export type Settings = typeof raw;

/**
 * Where the quote form sends requests. An empty address in the dashboard must never switch the form off (visitors would
 * be sent to their email app and the lead lost), so it falls back to the committed address, then to our own API.
 */
const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");
const quoteEndpoint = (saved: string) => saved.trim() || raw.forms.endpoint || (API_URL ? `${API_URL}/api/quote` : "");

export const buildSettings = (source: Settings): Settings => ({
  ...source,
  hero: { ...source.hero, poster: withBase(source.hero.poster) },
  about: { ...source.about, image: withBase(source.about.image) },
  cta: { ...source.cta, image: withBase(source.cta.image) },
  forms: { ...source.forms, endpoint: quoteEndpoint(source.forms.endpoint) },
});

// Validated at build time by scripts/validate-content.mjs. This is the copy built into the page.
export const settings: Settings = buildSettings(raw);
