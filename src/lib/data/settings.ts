import { withBase } from "@/lib/asset";
import raw from "../../../content/settings.json";

export type Settings = typeof raw;

export const buildSettings = (source: Settings): Settings => ({
  ...source,
  hero: { ...source.hero, poster: withBase(source.hero.poster) },
  about: { ...source.about, image: withBase(source.about.image) },
  cta: { ...source.cta, image: withBase(source.cta.image) },
});

// Validated at build time by scripts/validate-content.mjs. This is the copy built into the page.
export const settings: Settings = buildSettings(raw);
