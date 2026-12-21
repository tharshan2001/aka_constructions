import { BarChart3, Building2, ListChecks, MessageSquareQuote, Settings, Wrench, type LucideIcon } from "lucide-react";

export type Section = "settings" | "services" | "projects" | "stats" | "process" | "testimonials";

export const SECTIONS: { name: Section; title: string; description: string; icon: LucideIcon }[] = [
  { name: "settings", title: "Company & pages", description: "Contact details, hero, about, call-to-action and footer text.", icon: Settings },
  { name: "services", title: "Services", description: "The services shown on the homepage.", icon: Wrench },
  { name: "projects", title: "Projects", description: "Completed projects, their photos and details.", icon: Building2 },
  { name: "stats", title: "Statistics", description: "The headline numbers: years of experience, projects delivered and so on.", icon: BarChart3 },
  { name: "process", title: "Our process", description: "The steps from first conversation to handover.", icon: ListChecks },
  { name: "testimonials", title: "Testimonials", description: "What clients say about working with you.", icon: MessageSquareQuote },
];

export type View = { kind: "overview" } | { kind: "leads" } | { kind: "media" } | { kind: "publish" } | { kind: "content"; name: Section };

/** The address bar hash is the route, so the dashboard works as one static page and back/forward just work. */
export function parseHash(hash: string): View {
  const [kind, name] = hash.replace(/^#\/?/, "").split("/");
  if (kind === "leads") return { kind: "leads" };
  if (kind === "media") return { kind: "media" };
  if (kind === "publish") return { kind: "publish" };
  if (kind === "content") {
    const section = SECTIONS.find((s) => s.name === name);
    return { kind: "content", name: section ? section.name : SECTIONS[0].name };
  }
  return { kind: "overview" };
}

export const hrefFor = (view: View) => (view.kind === "content" ? `#/content/${view.name}` : view.kind === "overview" ? "#/" : `#/${view.kind}`);
