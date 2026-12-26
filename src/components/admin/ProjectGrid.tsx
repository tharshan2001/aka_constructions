"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Eye, EyeOff, GripVertical, ImagePlus, Loader2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { JsonSchema } from "@/lib/admin-api";
import { Thumb } from "./MediaLibrary";
import { blank, withNextId } from "./SchemaForm";
import { hrefFor } from "./nav";
import { isSampleProject } from "@/lib/data/projects";
import type { ProjectItem } from "./samples";
import { uploadPhoto, uploadProblem } from "./upload";

const editHref = (id: number) => hrefFor({ kind: "content", name: "projects", item: id });

type Props = { items: ProjectItem[]; schema: JsonSchema; errors: Record<string, string>; onChange: (change: (items: ProjectItem[]) => ProjectItem[]) => void };

/** Projects as cards: drag (or use the arrows) to reorder, hide, edit, or drop a photo to start a new one. */
export function ProjectGrid({ items, schema, errors, onChange }: Props) {
  const [dragging, setDragging] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [dropping, setDropping] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef(items);
  useEffect(() => {
    latest.current = items;
  }, [items]);

  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= items.length) return;
    onChange((list) => {
      const next = [...list];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });
  };
  const visible = items.filter((p) => !p.hidden).length;
  const toggle = (index: number) => {
    const project = items[index];
    if (!project.hidden && visible === 1) {
      toast.warning("At least one project must stay on the website.", { id: "last-project" });
      return;
    }
    onChange((list) => list.map((p) => (p.id === project.id ? { ...p, hidden: !project.hidden } : p)));
  };

  async function start(files: File[]) {
    if (!files.length || busy) return;
    setBusy(true);
    try {
      const urls: string[] = [];
      for (const file of files) urls.push((await uploadPhoto(file)).url);
      const project = { ...(withNextId(blank(schema), latest.current) as ProjectItem), image: urls[0], gallery: urls.slice(1) };
      onChange((list) => [...list, project]);
      window.location.hash = editHref(project.id);
    } catch (error) {
      toast.error(uploadProblem(error));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  const icon = "size-11 sm:size-8";
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-4">
      {items.map((project, index) => {
        const problem = Object.keys(errors).some((key) => key.startsWith(`items.${index}.`));
        const name = project.title || "Untitled project";
        return (
          <li
            key={project.id}
            draggable
            onDragStart={(e) => {
              setDragging(index);
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData("text/plain", String(project.id));
            }}
            onDragOver={(e) => {
              if (dragging === null) return;
              e.preventDefault();
              setOver(index);
            }}
            onDrop={(e) => {
              if (dragging === null) return;
              e.preventDefault();
              move(dragging, index);
              setDragging(null);
              setOver(null);
            }}
            onDragEnd={() => {
              setDragging(null);
              setOver(null);
            }}
            className={`flex flex-col overflow-hidden rounded-lg border bg-card ${dragging === index ? "opacity-50" : ""} ${over === index && dragging !== null && dragging !== index ? "outline outline-2 outline-primary" : ""}`}
          >
            <a href={editHref(project.id)} draggable={false} className="relative block" aria-label={`Edit ${name}`} tabIndex={-1}>
              <Thumb key={project.image} url={project.image} className={`aspect-[16/10] w-full ${project.hidden ? "opacity-45 grayscale" : ""}`} />
              <GripVertical className="absolute right-2 top-2 hidden size-7 cursor-grab rounded-md bg-background/90 p-1 text-foreground md:block" aria-hidden="true" />
            </a>
            <div className="flex flex-1 flex-col gap-2 p-3">
              <div>
                <p className="font-medium">{name}</p>
                <p className="text-sm text-muted-foreground">{[project.category, project.location].filter(Boolean).join(", ") || "No details yet"}</p>
              </div>
              <div className="flex flex-wrap gap-1.5 text-xs font-semibold empty:hidden">
                {problem && <span className="rounded-md bg-red-50 px-2 py-0.5 text-red-800">Needs attention</span>}
                {project.hidden && <span className="rounded-md bg-secondary px-2 py-0.5">Hidden</span>}
                {isSampleProject(project) && <span className="rounded-md bg-amber-50 px-2 py-0.5 text-amber-900">Sample, replace this</span>}
              </div>
              <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
                <Button asChild size="sm" variant="outline" className="min-h-11 sm:min-h-8">
                  <a href={editHref(project.id)} aria-label={`Edit ${name}`}>
                    <Pencil /> Edit
                  </a>
                </Button>
                <Button type="button" size="sm" variant="outline" className="min-h-11 sm:min-h-8" onClick={() => toggle(index)} aria-label={`${project.hidden ? "Show" : "Hide"} ${name}`}>
                  {project.hidden ? <Eye /> : <EyeOff />} {project.hidden ? "Show" : "Hide"}
                </Button>
                <span className="ml-auto flex">
                  <Button type="button" variant="ghost" size="icon" className={icon} disabled={index === 0} onClick={() => move(index, index - 1)} aria-label={`Move ${name} earlier`}>
                    <ArrowLeft />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" className={icon} disabled={index === items.length - 1} onClick={() => move(index, index + 1)} aria-label={`Move ${name} later`}>
                    <ArrowRight />
                  </Button>
                </span>
              </div>
            </div>
          </li>
        );
      })}
      <li>
        <button
          type="button"
          disabled={busy}
          onClick={() => input.current?.click()}
          onDragOver={(e) => {
            if (dragging !== null) return;
            e.preventDefault();
            setDropping(true);
          }}
          onDragLeave={() => setDropping(false)}
          onDrop={(e) => {
            if (dragging !== null) return;
            e.preventDefault();
            setDropping(false);
            void start([...e.dataTransfer.files]);
          }}
          className={`grid h-full min-h-44 w-full place-content-center justify-items-center gap-2 rounded-lg border-2 border-dashed p-6 text-center text-sm hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${dropping ? "border-primary bg-accent" : "border-input"}`}
        >
          {busy ? <Loader2 className="size-6 animate-spin text-muted-foreground" aria-hidden="true" /> : <ImagePlus className="size-6 text-muted-foreground" aria-hidden="true" />}
          <span className="font-medium">{busy ? "Uploading…" : "Add a project from photos"}</span>
          <span className="text-muted-foreground">Drop photos here or choose them</span>
        </button>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden aria-label="Photos for a new project" onChange={(e) => void start([...(e.target.files ?? [])])} />
      </li>
    </ul>
  );
}
