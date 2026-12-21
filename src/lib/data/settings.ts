import { withBase } from "@/lib/asset";
import raw from "../../../content/settings.json";

export type Settings = typeof raw;

// Validated at build time by scripts/validate-content.mjs.
export const settings: Settings = {
  ...raw,
  hero: { ...raw.hero, poster: withBase(raw.hero.poster) },
  about: { ...raw.about, image: withBase(raw.about.image) },
  cta: { ...raw.cta, image: withBase(raw.cta.image) },
};
