import { withBase } from "@/lib/asset";
import raw from "../../../content/projects.json";

export type Project = {
  id: number;
  /** URL segment, derived from the title (id appended if two titles collide). */
  slug: string;
  title: string;
  category: string;
  location: string;
  area: string;
  timeline: string;
  year: string;
  image: string;
  description: string;
  gallery: string[];
  /** Kept in the dashboard only. buildProjects leaves these out. */
  hidden?: boolean;
  /** Optional detail for the project page. Empty means the section is not shown. */
  overview?: string;
  client?: string;
  contractType?: string;
  teamSize?: string;
  scope?: string[];
  challenge?: string;
  result?: string;
  quote?: string;
  quoteBy?: string;
  milestones?: { title: string; date?: string; detail?: string }[];
};

/** The website was first filled with made-up projects abroad. They stay out of Google, and the dashboard asks to replace them. */
const SAMPLES = ["Summit Corporate Hub", "Horizon Heights Villas", "Alpha Logistics Park", "The Grand Boulevard"];
export const isSampleProject = (project: { title: string }) => SAMPLES.includes(project.title);

type RawProject = Omit<Project, "slug" | "gallery"> & { gallery?: string[] };

const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** Turns the saved content (items) into what the pages use. Also used on live content from the database. */
export function buildProjects(source: { items: unknown[] }): Project[] {
  const seen = new Set<string>();
  return (source.items as RawProject[]).filter((project) => !project.hidden).map((project) => {
    let slug = slugify(project.title) || `project-${project.id}`;
    if (seen.has(slug)) slug = `${slug}-${project.id}`;
    seen.add(slug);
    return {
      ...project,
      slug,
      image: withBase(project.image),
      gallery: (project.gallery ?? []).map(withBase),
    };
  });
}

// Content lives in /content/projects.json and is validated by scripts/validate-content.mjs. This is the copy built into the page.
export const projects: Project[] = buildProjects(raw);
