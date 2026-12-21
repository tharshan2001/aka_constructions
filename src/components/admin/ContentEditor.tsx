"use client";

import { useEffect, useRef, useState } from "react";
import { ExternalLink, History, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "./PageHeader";
import { PublishDialog } from "./PublishDialog";
import { SchemaForm, humanize } from "./SchemaForm";
import { setDirty } from "./dirty";
import { dateTime, nameFromEmail, timeAgo } from "./format";
import { Pager } from "./Pager";
import { SECTIONS, SETTINGS_PARTS, hrefFor, type SettingsPart } from "./nav";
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

export function ContentEditor({ name, part, data }: { name: string; part?: SettingsPart; data: Dashboard }) {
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
      toast.success(`${humanize(name)} saved. Publish when you want it on the website.`, { id: "save-result" });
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
        <AlertTitle>Could not load {humanize(name)}</AlertTitle>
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

  /** The settings page that holds a failing field, when it is not the one open now. */
  const elsewhere = (path: string) => {
    if (!part) return null;
    const found = SETTINGS_PARTS.find((x) => x.keys.includes(path.split(".")[0]));
    return found && found.id !== part ? found : null;
  };
  // A settings page shows only its own fields of the one saved document; edits are merged back into the whole.
  function formFor() {
    const keys = part ? SETTINGS_PARTS.find((x) => x.id === part)?.keys : undefined;
    const whole = (draft ?? {}) as Record<string, unknown>;
    const props = doc!.schema.properties ?? {};
    if (!keys) return <SchemaForm schema={doc!.schema} value={draft} onChange={setDraft} path="" label={humanize(name)} errors={errors} />;
    if (keys.length === 1) {
      const key = keys[0];
      return <SchemaForm schema={props[key]} value={whole[key]} onChange={(next) => setDraft({ ...whole, [key]: next })} path={key} label="" errors={errors} />;
    }
    const sub = { ...doc!.schema, properties: Object.fromEntries(keys.map((k) => [k, props[k]])) };
    return <SchemaForm schema={sub} value={whole} onChange={(next) => setDraft({ ...whole, ...(next as object) })} path="" label={humanize(name)} errors={errors} />;
  }
  const section = part ? SETTINGS_PARTS.find((x) => x.id === part) : SECTIONS.find((x) => x.name === name);
  const waiting = !dirty && data.pending.includes(name as never);
  // A page that is just one list needs no outer frame: the entries are the cards.
  const flat = Object.values(doc.schema.properties ?? {}).every((p) => p.type === "array");
  const form = formFor();

  return (
    <div>
      <PageHeader title={section?.title ?? humanize(name)} description={section?.description}>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <Badge variant={doc.source === "database" ? "default" : "secondary"}>{doc.source === "database" ? "Edited" : "Not edited yet"}</Badge>
          <span>{doc.updatedAt ? `Last saved ${timeAgo(doc.updatedAt)}${doc.updatedBy ? ` by ${nameFromEmail(doc.updatedBy)}` : ""}` : "Showing the original text"}</span>
          <Button variant="ghost" size="sm" asChild>
            <a href={withBase("/")} target="_blank" rel="noreferrer">
              <ExternalLink /> See the website
            </a>
          </Button>
        </div>
      </PageHeader>

      <div className="grid gap-5">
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
                {Object.entries(errors).slice(0, 6).map(([path, message]) => (
                  <li key={path}>
                    {path.split(".").map((p) => (/^\d+$/.test(p) ? `#${Number(p) + 1}` : p === "items" ? humanize(name) : humanize(p))).join(" › ")}: {message}
                    {elsewhere(path) && (
                      <>
                        {" "}
                        <a className="underline underline-offset-2" href={hrefFor({ kind: "content", name: "settings", part: elsewhere(path)!.id })}>
                          Open {elsewhere(path)!.title}
                        </a>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        {flat ? (
          form
        ) : (
          <Card>
            <CardContent className="pt-6">{form}</CardContent>
          </Card>
        )}
      </div>

      {/* Docked to the bottom of the scroll area while a long form scrolls. */}
      <div className="sticky bottom-0 z-10 mt-6 border-t bg-background py-3">
        <div className="flex items-center justify-between gap-2">
          <p className="min-w-0 text-sm text-muted-foreground" aria-live="polite">
            {saving ? (
              "Saving…"
            ) : errorCount > 0 ? (
              <span className="text-destructive">
                {errorCount} {errorCount === 1 ? "problem" : "problems"} to fix
              </span>
            ) : dirty ? (
              <>
                Unsaved changes<span className="hidden sm:inline">. Save or discard them to use History.</span>
              </>
            ) : waiting ? (
              "Saved. Not on the website yet."
            ) : (
              "All changes saved."
            )}
          </p>
          <div className="flex shrink-0 items-center gap-2">
            {dirty && (
              <Button variant="ghost" className="min-h-11 sm:min-h-9" onClick={() => { setDraft(doc.data); setErrors({}); }} disabled={saving}>
                Discard
              </Button>
            )}
            <History_ name={name} current={doc.updatedAt} onRestored={() => { data.reload(); load(); }} disabled={dirty} />
            {waiting && (
              <PublishDialog data={data}>
                <Button variant="outline" className="min-h-11 sm:min-h-9">
                  Publish
                </Button>
              </PublishDialog>
            )}
            <Button className="min-h-11 sm:min-h-9" onClick={save} disabled={!dirty || saving}>
              {saving ? <Loader2 className="animate-spin" /> : <Save />} {saving ? "Saving" : "Save"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function History_({ name, current, onRestored, disabled }: { name: string; current: string | null; onRestored: () => void; disabled: boolean }) {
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
      toast.success("Restored. The version you replaced is still in History.");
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
        <Button variant="outline" className="min-h-11 sm:min-h-9" disabled={disabled} aria-label="History of saved versions">
          <History /> <span className="hidden sm:inline">History</span>
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{humanize(name)} history</DialogTitle>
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
