"use client";

import { useEffect, useState } from "react";
import { History, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "./PageHeader";
import { SchemaForm, humanize } from "./SchemaForm";
import { SECTIONS } from "./nav";
import { api, ApiError, type ContentDoc, type Revision } from "@/lib/admin-api";

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : "never");

export function ContentEditor({ name }: { name: string }) {
  const [doc, setDoc] = useState<ContentDoc | null>(null);
  const [draft, setDraft] = useState<unknown>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [conflict, setConflict] = useState(false);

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

  // Warn before closing the tab with unsaved edits.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function save() {
    if (!doc) return;
    setSaving(true);
    setErrors({});
    try {
      const result = await api.saveContent(name, draft, doc.updatedAt);
      setDoc({ ...doc, data: draft, source: "database", updatedAt: result.updatedAt });
      toast.success(`${humanize(name)} saved. Press Publish to put it on the website.`);
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setConflict(true);
      } else if (error instanceof ApiError && error.errors.length) {
        setErrors(Object.fromEntries(error.errors.map((e) => [e.path, e.message])));
        toast.error(`${error.errors.length} field(s) need attention.`);
      } else {
        toast.error(error instanceof Error ? error.message : "Save failed.");
      }
    } finally {
      setSaving(false);
    }
  }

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

  const errorCount = Object.keys(errors).length;
  const section = SECTIONS.find((x) => x.name === name);

  return (
    <div>
      <PageHeader title={section?.title ?? humanize(name)} description={section?.description}>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Badge variant={doc.source === "database" ? "default" : "secondary"}>{doc.source === "database" ? "Edited" : "Original"}</Badge>
          <span>
            Saved {when(doc.updatedAt)}
            {doc.updatedBy ? ` by ${doc.updatedBy}` : ""}
          </span>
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
          <Alert variant="destructive">
            <AlertTitle>Fix {errorCount} field(s) before saving</AlertTitle>
            <AlertDescription>
              <ul className="list-disc pl-5">
                {Object.entries(errors).slice(0, 6).map(([path, message]) => (
                  <li key={path}>
                    {path.split(".").map((p) => (/^\d+$/.test(p) ? `#${Number(p) + 1}` : p === "items" ? humanize(name) : humanize(p))).join(" › ")}: {message}
                  </li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        <Card>
          <CardContent className="pt-6">
            <SchemaForm schema={doc.schema} value={draft} onChange={setDraft} path="" label={humanize(name)} errors={errors} />
          </CardContent>
        </Card>
      </div>

      {/* Stays in view while scrolling a long form. */}
      <div className="sticky bottom-4 z-10 mt-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-background/95 px-4 py-3 shadow-lg backdrop-blur">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {saving ? "Saving..." : dirty ? "You have unsaved changes." : "All changes saved."}
          </p>
          <div className="flex gap-2">
            {dirty && (
              <Button variant="ghost" onClick={() => { setDraft(doc.data); setErrors({}); }} disabled={saving}>
                Discard
              </Button>
            )}
            <History_ name={name} current={doc.updatedAt} onRestored={load} disabled={dirty} />
            <Button onClick={save} disabled={!dirty || saving}>
              {saving ? <Loader2 className="animate-spin" /> : <Save />} {saving ? "Saving" : "Save changes"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function History_({ name, current, onRestored, disabled }: { name: string; current: string | null; onRestored: () => void; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Revision[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    api.revisions(name).then(setItems).catch(() => setItems([]));
  }, [open, name]);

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
        if (next) setItems(null);
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" disabled={disabled} title={disabled ? "Save or discard your edits first" : undefined}>
          <History /> History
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
      </DialogContent>
    </Dialog>
  );
}
