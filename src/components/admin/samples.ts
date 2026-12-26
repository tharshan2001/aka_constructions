import type { ContentDoc } from "@/lib/admin-api";

// The website was first filled with made-up projects and quotes. These names are how the dashboard spots any still there.
const PROJECTS = ["Summit Corporate Hub", "Horizon Heights Villas", "Alpha Logistics Park", "The Grand Boulevard"];
const CLIENTS = ["Rohit Mehra", "Ananya Reddy", "Vikram Singh", "Priya Nair"];

export type ProjectItem = { id: number; title: string; image: string; category?: string; location?: string; hidden?: boolean } & Record<string, unknown>;

export const isSampleProject = (project: Pick<ProjectItem, "title">) => PROJECTS.includes(project.title);

const items = <T,>(doc: ContentDoc) => ((doc.data as { items?: T[] })?.items ?? []) as T[];

export type SetupStep = { id: string; title: string; detail: string; href: string; optional?: boolean };

/** What the website still needs before it is really theirs. Empty once everything is done. */
export function setupSteps(settings: ContentDoc, projects: ContentDoc, testimonials: ContentDoc): SetupStep[] {
  const saved = settings.data as { forms?: { notifyEmail?: string }; company?: { email?: string }; tracking?: { clarityId?: string } };
  const steps: SetupStep[] = [];
  const template = /@buildcraft\.com$/i;
  if (template.test(saved.company?.email ?? "")) steps.push({ id: "company", title: "Fix your contact email", detail: `It is still set to ${saved.company!.email}`, href: "#/content/settings/company" });
  if (template.test(saved.forms?.notifyEmail ?? "")) steps.push({ id: "email", title: "Fix the quote form email", detail: `It is still set to ${saved.forms!.notifyEmail}`, href: "#/content/settings/forms" });
  const samples = items<ProjectItem>(projects).filter((p) => isSampleProject(p) && !p.hidden).length;
  if (samples) steps.push({ id: "projects", title: `Replace ${samples} sample project${samples === 1 ? "" : "s"}`, detail: "Add your own photos and details", href: "#/content/projects" });
  const quotes = items<{ name: string }>(testimonials).filter((t) => CLIENTS.includes(t.name)).length;
  if (quotes) steps.push({ id: "testimonials", title: `Replace ${quotes} sample testimonial${quotes === 1 ? "" : "s"}`, detail: "Use words from your own clients", href: "#/content/testimonials" });
  // Tracking is a choice, so on its own it is not a reason to keep the list on screen.
  if (steps.length && !saved.tracking?.clarityId) steps.push({ id: "tracking", title: "Turn on visitor tracking", detail: "Optional. Needs a free Clarity ID", href: "#/content/settings/tracking", optional: true });
  return steps;
}
