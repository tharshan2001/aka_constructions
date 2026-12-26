"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/admin-api";
import { MediaLibrary, Thumb } from "./MediaLibrary";
import { PageFrame } from "./PageHeader";
import { isImagePath } from "./SchemaForm";
import { ON_THE_PAGE, hrefFor, hrefOf, pageFor, pageForSetting, type Section } from "./nav";

export type Place = { title: string; href: string };
/** Which pages use a photo, by its address. */
export type PhotoUse = Map<string, Place[]>;

function findPhotos(value: unknown, path: string, found: (url: string) => void) {
  if (typeof value === "string") {
    if (value && isImagePath(path)) found(value);
  } else if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) findPhotos(child, path ? `${path}.${key}` : key, found);
  }
}

export function photoUse(docs: { name: string; data: unknown }[]): PhotoUse {
  const use: PhotoUse = new Map();
  const add = (url: string, place: Place) => {
    const places = use.get(url) ?? [];
    if (!places.some((p) => p.href === place.href)) use.set(url, [...places, place]);
  };
  for (const { name, data } of docs) {
    if (name === "projects") {
      for (const project of (data as { items: { id: number; title: string }[] }).items) {
        findPhotos(project, "", (url) => add(url, { title: project.title, href: hrefFor({ kind: "content", name: "projects", item: project.id }) }));
      }
    } else if (name === "settings") {
      for (const [key, part] of Object.entries(data as object)) {
        const page = pageForSetting(key);
        if (page) findPhotos(part, key, (url) => add(url, { title: page.title, href: hrefOf(page) }));
      }
    } else {
      const page = pageFor(name as Section);
      findPhotos(data, "", (url) => add(url, { title: page.title, href: hrefOf(page) }));
    }
  }
  return use;
}

export function UsedIn({ places }: { places: Place[] | undefined }) {
  if (!places?.length) return <>Not used yet</>;
  return (
    <>
      Used in{" "}
      {places.map((place, i) => (
        <span key={place.href}>
          {i > 0 && ", "}
          <a href={place.href} className="text-foreground underline underline-offset-2 hover:text-primary">
            {place.title}
          </a>
        </span>
      ))}
    </>
  );
}

export function PhotosPage() {
  const [use, setUse] = useState<PhotoUse | null>(null);

  useEffect(() => {
    let live = true;
    const names = [...new Set(["projects", ...ON_THE_PAGE.map((p) => p.name)])];
    Promise.all(names.map((name) => api.getContent(name)))
      .then((docs) => live && setUse(photoUse(docs)))
      .catch(() => {}); // Without it the photos are still listed, only not where they are used.
    return () => {
      live = false;
    };
  }, []);

  const elsewhere = use ? [...use].filter(([url]) => !url.includes("/api/media/")) : [];
  return (
    <PageFrame title="Photos" description="Add photos here, then pick them on the page you want to change.">
      <MediaLibrary use={use} />
      {elsewhere.length > 0 && (
        <section className="mt-8" aria-labelledby="other-photos">
          <h2 id="other-photos" className="font-semibold">
            Other photos on the website
          </h2>
          <p className="mb-3 text-sm text-muted-foreground">These came with the site and were not uploaded here. Open the page to swap one for your own.</p>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {elsewhere.map(([url, places]) => (
              <li key={url} className="p-1">
                <Thumb url={url} className="aspect-[4/3] w-full rounded-md" />
                <p className="mt-1 text-sm text-muted-foreground">
                  <UsedIn places={places} />
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </PageFrame>
  );
}
