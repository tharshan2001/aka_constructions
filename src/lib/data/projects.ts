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
};

type RawProject = Omit<Project, "slug" | "gallery"> & { gallery?: string[] };

const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

// Content lives in /content/projects.json and is validated by scripts/validate-content.mjs.
const seen = new Set<string>();
export const projects: Project[] = (raw.items as RawProject[]).map((project) => {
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
