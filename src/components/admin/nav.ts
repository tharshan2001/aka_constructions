import { Activity, BarChart3, Building2, CircleHelp, Contact, Info, ListChecks, Mail, Megaphone, MessageSquareQuote, PanelTop, Search, Star, Wrench, type LucideIcon } from "lucide-react";

export type Section = "settings" | "services" | "projects" | "stats" | "process" | "testimonials" | "faq";

export const SECTIONS: { name: Section; title: string; description: string; icon: LucideIcon }[] = [
  { name: "services", title: "Services", description: "The services shown on the homepage.", icon: Wrench },
  { name: "projects", title: "Projects", description: "Completed projects, their photos and details.", icon: Building2 },
  { name: "stats", title: "Statistics", description: "The headline numbers: years of experience, projects delivered and so on.", icon: BarChart3 },
  { name: "process", title: "Our process", description: "The steps from first conversation to handover.", icon: ListChecks },
  { name: "testimonials", title: "Testimonials", description: "What clients say about working with you.", icon: MessageSquareQuote },
  { name: "faq", title: "Questions & answers", description: "Common questions on the homepage. Google and AI assistants read these too.", icon: CircleHelp },
];

/** One saved document (`settings`) is edited as several small pages, each showing only some of its top-level fields. */
export type SettingsPart = "company" | "hero" | "about" | "cta" | "seo" | "reviews" | "forms" | "tracking";

export const SETTINGS_PARTS: { id: SettingsPart; title: string; description: string; icon: LucideIcon; keys: string[] }[] = [
  { id: "company", title: "Company details", description: "Name, address, phone, email, opening hours and the footer text.", icon: Contact, keys: ["company", "footer"] },
  { id: "hero", title: "Homepage banner", description: "The big headline and picture at the top of the homepage.", icon: PanelTop, keys: ["hero"] },
  { id: "about", title: "About us", description: "The about section: heading, text and picture.", icon: Info, keys: ["about"] },
  { id: "cta", title: "Call to action", description: "The banner that invites visitors to ask for a quote.", icon: Megaphone, keys: ["cta"] },
  { id: "seo", title: "Search listing", description: "The title and description people see on Google.", icon: Search, keys: ["seo"] },
  { id: "reviews", title: "Google reviews", description: "Reviews copied from your Google profile, shown below the testimonials.", icon: Star, keys: ["googleReviews"] },
  { id: "forms", title: "Contact form", description: "Where quote requests are sent and who is told about them.", icon: Mail, keys: ["forms"] },
  { id: "tracking", title: "Visitor tracking", description: "IDs for heatmaps (Microsoft Clarity) and Facebook ads (Meta Pixel). Leave a box empty to keep that tool off. Visitors are asked before anything starts.", icon: Activity, keys: ["tracking"] },
];

export type View =
  | { kind: "overview" }
  | { kind: "leads" }
  | { kind: "media" }
  | { kind: "account" }
  | { kind: "content"; name: Section; part?: SettingsPart };

/** The token of an emailed reset link (#/reset/<token>), or null on any other page. */
export const resetToken = (hash: string) => /^#\/reset\/([\w-]+)$/.exec(hash)?.[1] ?? null;

/** The address bar hash is the route, so the dashboard works as one static page and back/forward just work. */
export function parseHash(hash: string): View {
  const [kind, name, part] = hash.replace(/^#\/?/, "").split("/");
  if (kind === "leads") return { kind: "leads" };
  if (kind === "media") return { kind: "media" };
  if (kind === "account") return { kind: "account" };
  if (kind === "content") {
    if (name === "settings") return { kind: "content", name: "settings", part: SETTINGS_PARTS.find((p) => p.id === part)?.id ?? SETTINGS_PARTS[0].id };
    const section = SECTIONS.find((s) => s.name === name);
    return section ? { kind: "content", name: section.name } : { kind: "content", name: "settings", part: SETTINGS_PARTS[0].id };
  }
  return { kind: "overview" };
}

export const hrefFor = (view: View) => (view.kind === "content" ? `#/content/${view.name}${view.part ? `/${view.part}` : ""}` : view.kind === "overview" ? "#/" : `#/${view.kind}`);

/** Every page an editor can open to change the website, in sidebar order. */
export const EDIT_LINKS = [
  ...SETTINGS_PARTS.map((p) => ({ key: p.id, doc: "settings" as Section, title: p.title, description: p.description, icon: p.icon, view: { kind: "content", name: "settings", part: p.id } as View })),
  ...SECTIONS.map((s) => ({ key: s.name, doc: s.name, title: s.title, description: s.description, icon: s.icon, view: { kind: "content", name: s.name } as View })),
];
