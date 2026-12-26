"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ExternalLink, History, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { PageFrame } from "./PageHeader";
import { ProjectGrid } from "./ProjectGrid";
import { SchemaForm } from "./SchemaForm";
import { SitePreview } from "./SitePreview";
import { setDirty } from "./dirty";
import { dateTime, nameFromEmail, timeAgo } from "./format";
import { Pager } from "./Pager";
import { fieldLabel } from "./labels";
import { BEHIND_THE_SCENES, ON_THE_PAGE, hrefFor, hrefOf, pageFor, pageForSetting, type Section, type SettingsPart } from "./nav";
import type { ProjectItem } from "./samples";
import type { Dashboard } from "./useDashboard";
import { api, ApiError, type ContentDoc, type Page, type Revision } from "@/lib/admin-api";
import { withBase } from "@/lib/asset";

const when = (iso: string | null) => (iso ? dateTime(iso) : "never");

/** The schema checker speaks in developer terms; editors get plain sentences. */
export function friendly(message: string): string {
  const atLeast = /(?:>=|at least)\s*(\d+)/.exec(message);
  const atMost = /(?:<=|at most)\s*(\d+)/.exec(message);
  if (/too small/i.test(message)) {
    if (/string/i.test(message)) return atLeast && atLeast[1] !== "1" ? `Write at least ${atLeast[1]} characters.` : "This cannot be empty.";
    return atLeast ? `Enter ${atLeast[1]} or more.` : "This number is too small.";
  }
  if (/too big/i.test(message)) {
    if (/string/i.test(message)) return atMost ? `Keep this to ${atMost[1]} characters or fewer.` : "This is too long.";
    return atMost ? `Enter ${atMost[1]} or less.` : "This number is too big.";
  }
  if (/invalid url/i.test(message)) return "Enter a full web address, starting with https://";
  if (/invalid email/i.test(message)) return "Enter a valid email address.";
  if (/expected number/i.test(message)) return "Enter a number.";
  if (/expected string/i.test(message)) return "This needs some text.";
  return message;
}

export function ContentEditor({ name, part, item, data }: { name: Section; part?: SettingsPart; item?: number; data: Dashboard }) {
  const isProjects = name === "projects";
  const [doc, setDoc] = useState<ContentDoc | null>(null);
  const [draft, setDraft] = useState<unknown>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failedSaves, setFailedSaves] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [conflict, setConflict] = useState(false);
  const summary = useRef<HTMLDivElement>(null);

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    api
      .getContent(name)
      .then((next) => {
        if (!live) return;
        setDoc(next);
        setDraft(next.data);
        setLoadError(null);
      })
      .catch((error) => live && setLoadError(error instanceof Error ? error.message : "Could not load this section."));
    return () => {
      live = false;
    };
  }, [name, attempt]);

  /** For buttons: clear the screen, then fetch again. */
  const load = () => {
    setDoc(null);
    setConflict(false);
    setErrors({});
    setAttempt((n) => n + 1);
  };

  const dirty = doc !== null && JSON.stringify(draft) !== JSON.stringify(doc.data);
  const errorCount = Object.keys(errors).length;

  // Warn before closing the tab, and before a sidebar link is followed, while edits are unsaved.
  useEffect(() => {
    setDirty(dirty);
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      setDirty(false);
    };
  }, [dirty]);

  // A failed save brings the problem list into view; with a long form it would otherwise sit far above the Save button.
  useEffect(() => {
    if (failedSaves === 0) return;
    summary.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    summary.current?.focus({ preventScroll: true });
  }, [failedSaves]);

  async function save() {
    if (!doc || saving || !dirty) return;
    setSaving(true);
    setErrors({});
    try {
      const result = await api.saveContent(name, draft, doc.updatedAt);
      setDoc({ ...doc, data: draft, source: "database", updatedAt: result.updatedAt, updatedBy: doc.updatedBy });
      data.reload();
      toast.success("Saved. It is on the website within a few seconds.", { id: "save-result" });
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setConflict(true);
      } else if (error instanceof ApiError && error.errors.length) {
        setErrors(Object.fromEntries(error.errors.map((e) => [e.path, friendly(e.message)])));
        setFailedSaves((n) => n + 1);
        toast.warning(`${error.errors.length} ${error.errors.length === 1 ? "field needs" : "fields need"} attention before this can be saved.`, { id: "save-result" });
      } else {
        toast.error(error instanceof Error ? error.message : "Save failed.", { id: "save-result", duration: 8000, action: { label: "Try again", onClick: () => void saveRef.current() } });
      }
    } finally {
      setSaving(false);
    }
  }

  // Ctrl/Cmd+S saves, like every other editor.
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void saveRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (loadError) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Could not load {pageFor(name, part).title}</AlertTitle>
        <AlertDescription className="grid gap-3">
          {loadError}
          <Button variant="outline" className="justify-self-start text-foreground" onClick={load}>
            Try again
          </Button>
        </AlertDescription>
      </Alert>
    );
  }
  if (!doc) return <Skeleton className="h-96 w-full" aria-label="Loading" />;

  const page = pageFor(name, part);
  const items = isProjects ? (draft as { items: ProjectItem[] }).items : [];
  const index = isProjects && item !== undefined ? items.findIndex((p) => p.id === item) : -1;
  // Always changes the newest draft: a photo upload can finish after other edits were made.
  const setItems = (change: (items: ProjectItem[]) => ProjectItem[]) => setDraft((latest: unknown) => ({ ...(latest as object), items: change((latest as { items: ProjectItem[] }).items) }));

  /** The page that holds a failing field, when it is not the one open now. */
  const elsewhere = (path: string): { title: string; href: string } | null => {
    if (isProjects) {
      const project = items[Number(path.split(".")[1])];
      return project && project.id !== item ? { title: project.title || "this project", href: hrefFor({ kind: "content", name, item: project.id }) } : null;
    }
    const found = part ? pageForSetting(path.split(".")[0]) : undefined;
    return found && found.part !== part ? { title: found.title, href: hrefOf(found) } : null;
  };

  // A settings page shows only its own fields of the one saved document; edits are merged back into the whole.
  function formFor() {
    const whole = (draft ?? {}) as Record<string, unknown>;
    const props = doc!.schema.properties ?? {};
    if (index >= 0) return <SchemaForm schema={props.items.items!} value={items[index]} onChange={(next) => setItems((list) => list.map((p, i) => (i === index ? (next as ProjectItem) : p)))} path={`items.${index}`} label="" errors={errors} />;
    const keys = page.keys;
    if (!keys) return <SchemaForm schema={doc!.schema} value={draft} onChange={setDraft} path="" label={page.title} errors={errors} />;
    if (keys.length === 1) {
      const key = keys[0];
      return <SchemaForm schema={props[key]} value={whole[key]} onChange={(next) => setDraft({ ...whole, [key]: next })} path={key} label="" errors={errors} />;
    }
    const sub = { ...doc!.schema, properties: Object.fromEntries(keys.map((k) => [k, props[k]])) };
    return <SchemaForm schema={sub} value={whole} onChange={(next) => setDraft({ ...whole, ...(next as object) })} path="" label={page.title} errors={errors} />;
  }

  const grid = isProjects && item === undefined;
  // A page that is just one list needs no outer frame: the entries are the cards.
  const flat = index < 0 && Object.values(doc.schema.properties ?? {}).every((p) => p.type === "array");
  const form = grid ? (
    <ProjectGrid items={items} schema={doc.schema.properties!.items.items!} errors={errors} onChange={setItems} />
  ) : isProjects && index < 0 ? (
    <p className="rounded-lg border bg-card p-8 text-center text-sm text-muted-foreground">This project is not on the list any more.</p>
  ) : (
    <div className={`min-w-0 [container-type:inline-size] ${flat ? "" : "rounded-lg border bg-card p-4 sm:p-5"}`}>{formFor()}</div>
  );

  const state = saving ? (
    "Saving…"
  ) : errorCount > 0 ? (
    <span className="text-destructive">
      {errorCount} {errorCount === 1 ? "problem" : "problems"} to fix
    </span>
  ) : dirty ? (
    "Not saved yet"
  ) : (
    <>
      All changes are live
      {doc.updatedAt && <span className="hidden sm:inline">. Last saved {timeAgo(doc.updatedAt)}{doc.updatedBy ? ` by ${nameFromEmail(doc.updatedBy)}` : ""}.</span>}
    </>
  );
  const footer = (
    <div className="flex items-center justify-between gap-2">
      <p className="min-w-0 text-sm text-muted-foreground" aria-live="polite">
        {state}
      </p>
      <div className="flex shrink-0 items-center gap-2">
        {dirty ? (
          <Button size="sm" variant="outline" className="min-h-11 sm:min-h-8" onClick={() => { setDraft(doc.data); setErrors({}); }} disabled={saving}>
            Undo<span className="hidden sm:inline"> changes</span>
          </Button>
        ) : (
          <History_ name={name} title={page.part ? "Website settings" : page.title} current={doc.updatedAt} onRestored={() => { data.reload(); load(); }} />
        )}
        <Button size="sm" className="min-h-11 sm:min-h-8" onClick={save} disabled={!dirty || saving}>
          {saving && <Loader2 className="animate-spin" />} {saving ? "Saving" : "Save and publish"}
        </Button>
      </div>
    </div>
  );

  const alerts = (
    <>
      {conflict && (
        <Alert variant="destructive">
          <AlertTitle>Someone else saved this section first</AlertTitle>
          <AlertDescription className="grid gap-3">
            Your edits were not saved, so nothing was overwritten. Reload to see their version, then re-apply your changes.
            <Button variant="outline" className="justify-self-start text-foreground" onClick={load}>
              Reload latest
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {errorCount > 0 && (
        <Alert variant="destructive" ref={summary} tabIndex={-1}>
          <AlertTitle>
            Fix {errorCount} {errorCount === 1 ? "field" : "fields"} before saving
          </AlertTitle>
          <AlertDescription>
            <ul className="list-disc pl-5">
              {Object.entries(errors).slice(0, 6).map(([path, message]) => {
                const other = elsewhere(path);
                const position = /^items\.(\d+)/.exec(path)?.[1];
                return (
                  <li key={path}>
                    {isProjects && position ? `${items[Number(position)]?.title || "Untitled project"}: ` : position ? `Number ${Number(position) + 1}: ` : ""}
                    {path === "items" ? message : `${fieldLabel(path)}. ${message}`}
                    {other && (
                      <>
                        {" "}
                        <a className="underline underline-offset-2" href={other.href}>
                          Open {other.title}
                        </a>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          </AlertDescription>
        </Alert>
      )}
    </>
  );

  if (isProjects) {
    const project = index >= 0 ? items[index] : undefined;
    return (
      <PageFrame
        title={grid ? page.title : project?.title || "New project"}
        description={grid ? `${page.description} Drag a card or use its arrows to change the order.` : project?.hidden ? "This project is hidden from the website." : undefined}
        actions={
          grid ? undefined : (
            <div className="flex gap-2">
              <Button asChild size="sm" variant="outline" className="min-h-11 sm:min-h-8">
                <a href={hrefOf(page)}>
                  <ArrowLeft /> All projects
                </a>
              </Button>
              {project && (
                <RemoveProject
                  name={project.title || "this project"}
                  last={items.filter((p) => !p.hidden && p.id !== project.id).length === 0}
                  onRemove={() => {
                    setItems((list) => list.filter((p) => p.id !== project.id));
                    window.location.hash = hrefOf(page);
                  }}
                />
              )}
            </div>
          )
        }
        footer={footer}
      >
        <div className="grid gap-5">
          {alerts}
          {project ? (
            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
              {form}
              <div className="order-first lg:sticky lg:top-0 lg:order-none">
                {/* A hidden project is still worth looking at before it is shown. */}
                <SitePreview show="project" name={name} projectId={project.id} data={{ items: items.map((p) => (p.id === project.id ? { ...p, hidden: false } : p)) }} />
              </div>
            </div>
          ) : (
            form
          )}
        </div>
      </PageFrame>
    );
  }

  return (
    <PageFrame
      title={page.title}
      description={page.description}
      actions={
        <Button variant="outline" size="sm" asChild className="hidden sm:inline-flex">
          <a href={withBase("/")} target="_blank" rel="noreferrer">
            <ExternalLink /> View website
          </a>
        </Button>
      }
      toolbar={<div className="xl:hidden"><SectionNav current={page.id} row /></div>}
      footer={footer}
    >
      <div className="grid items-start gap-5 xl:grid-cols-[11rem_minmax(0,1fr)]">
        <div className="sticky top-0 hidden xl:block">
          <SectionNav current={page.id} />
        </div>
        <div className="grid min-w-0 gap-5">
          {alerts}
          <div className={page.preview ? "grid items-start gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]" : "max-w-2xl"}>
            {form}
            {page.preview && (
              <div className="order-first min-w-0 lg:sticky lg:top-0 lg:order-none">
                <SitePreview show={page.preview} name={name} data={draft} />
              </div>
            )}
          </div>
        </div>
      </div>
    </PageFrame>
  );
}

/** The website's sections: a list beside the form, or one scrolling row when there is no room for that. */
function SectionNav({ current, row = false }: { current: string; row?: boolean }) {
  const active = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (row) active.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [row, current]);
  const link = (page: (typeof ON_THE_PAGE)[number]) => (
    <a
      key={page.id}
      ref={page.id === current ? active : undefined}
      href={hrefOf(page)}
      aria-current={page.id === current ? "page" : undefined}
      className={`flex shrink-0 items-center whitespace-nowrap rounded-md px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${row ? "min-h-11" : "min-h-9"} ${page.id === current ? "bg-orange-100 font-semibold text-orange-950" : "hover:bg-accent"}`}
    >
      {page.title}
    </a>
  );
  if (row) {
    return (
      <nav aria-label="Website sections" className="flex gap-1 overflow-x-auto rounded-lg border bg-card p-1">
        {[...ON_THE_PAGE, ...BEHIND_THE_SCENES].map(link)}
      </nav>
    );
  }
  return (
    <nav aria-label="Website sections" className="grid gap-4">
      <div className="grid gap-0.5">
        <p className="px-3 pb-1 text-sm text-muted-foreground">On the homepage</p>
        {ON_THE_PAGE.map(link)}
      </div>
      <div className="grid gap-0.5">
        <p className="px-3 pb-1 text-sm text-muted-foreground">Behind the scenes</p>
        {BEHIND_THE_SCENES.map(link)}
      </div>
    </nav>
  );
}

function RemoveProject({ name, last, onRemove }: { name: string; last: boolean; onRemove: () => void }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="min-h-11 text-destructive hover:text-destructive sm:min-h-8">
          <Trash2 /> Remove
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{last ? "This is the only project visitors can see" : `Remove ${name}?`}</DialogTitle>
          <DialogDescription>
            {last ? "Add or show another project first, then remove this one." : "It leaves the website when you press Save and publish. Until then, Undo changes brings it back. To keep it for later, hide it instead."}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">{last ? "Close" : "Keep it"}</Button>
          </DialogClose>
          {!last && (
            <DialogClose asChild>
              <Button variant="destructive" onClick={onRemove}>
                Remove project
              </Button>
            </DialogClose>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function History_({ name, title, current, onRestored }: { name: string; title: string; current: string | null; onRestored: () => void }) {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<Page<Revision> | null>(null);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState<string | null>(null);
  const items = list?.items ?? null;

  useEffect(() => {
    if (!open) return;
    let live = true;
    api
      .revisions(name, page, 8)
      .then((next) => live && setList(next))
      .catch(() => live && setList({ items: [], total: 0, page: 1, pageSize: 8 }));
    return () => {
      live = false;
    };
  }, [open, name, page]);

  async function restore(revision: Revision) {
    setBusy(revision.updatedAt);
    try {
      await api.restore(name, revision.updatedAt, current);
      toast.success("Restored. The version you replaced is still under Earlier versions.");
      setOpen(false);
      onRestored();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Restore failed.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setList(null);
          setPage(1);
        }
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="min-h-11 sm:min-h-8" aria-label="Earlier versions">
          <History /> <span className="hidden sm:inline">Earlier versions</span>
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Earlier versions: {title}</DialogTitle>
          <DialogDescription>Earlier saved versions. Restoring one is saved as a new version, so you can undo it.</DialogDescription>
        </DialogHeader>
        {items === null ? (
          <Skeleton className="h-24 w-full" />
        ) : items.length === 0 ? (
          <p className="text-sm text-muted-foreground">No earlier versions yet. They appear after the second save.</p>
        ) : (
          <ul className="grid gap-2">
            {items.map((revision) => (
              <li key={revision.updatedAt} className="flex items-center justify-between gap-3 rounded-md border p-3 text-sm">
                <span>
                  {when(revision.updatedAt)}
                  <span className="block text-muted-foreground">{revision.updatedBy}</span>
                </span>
                <Button variant="outline" size="sm" disabled={busy !== null} onClick={() => restore(revision)}>
                  {busy === revision.updatedAt ? <Loader2 className="animate-spin" /> : null} Restore
                </Button>
              </li>
            ))}
          </ul>
        )}
        {list && <Pager page={list.page} pageSize={list.pageSize} total={list.total} noun="versions" onPage={setPage} />}
      </DialogContent>
    </Dialog>
  );
}
