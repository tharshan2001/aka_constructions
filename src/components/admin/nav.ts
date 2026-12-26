import { Activity, BarChart3, Building2, CircleHelp, Contact, Info, ListChecks, Mail, Megaphone, MessageSquareQuote, PanelTop, Search, Star, Wrench, type LucideIcon } from "lucide-react";

export type Section = "settings" | "services" | "projects" | "stats" | "process" | "testimonials" | "faq";

/** One saved document (`settings`) is edited as several small pages, each showing only some of its top-level fields. */
export type SettingsPart = "company" | "hero" | "about" | "cta" | "seo" | "reviews" | "forms" | "tracking";

/** What the preview can draw. Pages without one have nothing visitors can see. */
export type PreviewId = "hero" | "stats" | "services" | "about" | "process" | "testimonials" | "reviews" | "faq" | "cta" | "company" | "seo" | "project";

type WebsitePage = { id: string; name: Section; part?: SettingsPart; keys?: string[]; title: string; description: string; icon: LucideIcon; preview?: PreviewId };

/** The Website page's sections. The first group is in the order visitors meet them on the homepage. */
export const ON_THE_PAGE: WebsitePage[] = [
  { id: "hero", name: "settings", part: "hero", keys: ["hero"], title: "Top banner", description: "The big headline and photo at the top of the homepage.", icon: PanelTop, preview: "hero" },
  { id: "stats", name: "stats", title: "Numbers", description: "Years of experience, projects delivered and so on.", icon: BarChart3, preview: "stats" },
  { id: "services", name: "services", title: "Services", description: "The kinds of work you do.", icon: Wrench, preview: "services" },
  { id: "about", name: "settings", part: "about", keys: ["about"], title: "About us", description: "Who you are, with a photo.", icon: Info, preview: "about" },
  { id: "process", name: "process", title: "Our process", description: "The steps from first conversation to handover.", icon: ListChecks, preview: "process" },
  { id: "testimonials", name: "testimonials", title: "Testimonials", description: "What clients say about working with you.", icon: MessageSquareQuote, preview: "testimonials" },
  { id: "reviews", name: "settings", part: "reviews", keys: ["googleReviews"], title: "Google reviews", description: "Reviews copied from your Google profile. Hidden while the list is empty.", icon: Star, preview: "reviews" },
  { id: "faq", name: "faq", title: "Questions", description: "Common questions and answers. Google and AI assistants read these too.", icon: CircleHelp, preview: "faq" },
  { id: "cta", name: "settings", part: "cta", keys: ["cta"], title: "Get a quote", description: "The banner that invites visitors to ask for a quote.", icon: Megaphone, preview: "cta" },
  { id: "company", name: "settings", part: "company", keys: ["company", "footer"], title: "Contact details", description: "Name, address, phone, email, opening hours and the footer.", icon: Contact, preview: "company" },
];

export const BEHIND_THE_SCENES: WebsitePage[] = [
  { id: "seo", name: "settings", part: "seo", keys: ["seo"], title: "Google listing", description: "The title and text people see when they find you on Google.", icon: Search, preview: "seo" },
  { id: "forms", name: "settings", part: "forms", keys: ["forms"], title: "Quote form", description: "Where quote requests go and who is told about them.", icon: Mail },
  { id: "tracking", name: "settings", part: "tracking", keys: ["tracking"], title: "Visitor tracking", description: "IDs for heatmaps (Microsoft Clarity) and Facebook ads (Meta Pixel). Leave a box empty to keep that tool off. Visitors are asked before anything starts.", icon: Activity },
];

export const PROJECTS_PAGE: WebsitePage = { id: "projects", name: "projects", title: "Projects", description: "The first 4 show on the homepage. All of them are on the projects page.", icon: Building2 };

const WEBSITE = [...ON_THE_PAGE, ...BEHIND_THE_SCENES];

/** The page that edits a saved document, or one part of the settings. */
export const pageFor = (name: Section, part?: SettingsPart) => (name === "projects" ? PROJECTS_PAGE : (WEBSITE.find((p) => p.name === name && p.part === part) ?? WEBSITE[0]));
/** The page that holds a top-level field of the settings document. */
export const pageForSetting = (key: string) => WEBSITE.find((p) => p.keys?.includes(key));

export type View =
  | { kind: "overview" }
  | { kind: "leads"; id?: string }
  | { kind: "media" }
  | { kind: "account" }
  /** `item` is the id of the project being edited. */
  | { kind: "content"; name: Section; part?: SettingsPart; item?: number };

/** The token of an emailed reset link (#/reset/<token>), or null on any other page. */
export const resetToken = (hash: string) => /^#\/reset\/([\w-]+)$/.exec(hash)?.[1] ?? null;

/** The address bar hash is the route, so the dashboard works as one static page and back/forward just work. */
export function parseHash(hash: string): View {
  const [kind, name, part] = hash.replace(/^#\/?/, "").split("/");
  if (kind === "leads") return { kind: "leads", id: name && /^\w+$/.test(name) ? name : undefined };
  if (kind === "media") return { kind: "media" };
  if (kind === "account") return { kind: "account" };
  if (kind === "content") {
    if (name === "projects") return { kind: "content", name, item: /^\d+$/.test(part ?? "") ? Number(part) : undefined };
    const page = WEBSITE.find((p) => p.name === name && (p.part ?? "") === (part ?? "")) ?? WEBSITE[0];
    return { kind: "content", name: page.name, part: page.part };
  }
  return { kind: "overview" };
}

export function hrefFor(view: View): string {
  if (view.kind === "overview") return "#/";
  if (view.kind === "leads") return view.id ? `#/leads/${view.id}` : "#/leads";
  if (view.kind === "content") return `#/content/${[view.name, view.part ?? view.item].filter((x) => x !== undefined).join("/")}`;
  return `#/${view.kind}`;
}

export const hrefOf = (page: WebsitePage) => hrefFor({ kind: "content", name: page.name, part: page.part });
