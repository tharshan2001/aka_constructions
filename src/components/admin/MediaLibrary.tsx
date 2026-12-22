"use client";

import { useEffect, useRef, useState } from "react";
import { ImageIcon, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { withBase } from "@/lib/asset";
import { api, ApiError, type MediaItem, type Page } from "@/lib/admin-api";
import { Pager } from "./Pager";
import { localPreviews, prepareImage } from "@/lib/image-prepare";

export const previewSrc = (url: string) => localPreviews.get(url) ?? withBase(url);

export function Thumb({ url, className = "" }: { url: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (!url || failed) {
    return (
      <span className={`grid place-items-center bg-secondary text-muted-foreground ${className}`} aria-hidden="true">
        <ImageIcon className="size-5" />
      </span>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={previewSrc(url)} alt="" className={`object-cover ${className}`} onError={() => setFailed(true)} />;
}

const PAGE_SIZE = 24;
const kb = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

/** Upload new images and browse the ones already stored. With onSelect, clicking an image picks it. */
export function MediaLibrary({ onSelect }: { onSelect?: (url: string) => void }) {
  const [list, setList] = useState<Page<MediaItem> | null>(null);
  const [page, setPage] = useState(1);
  const [fetching, setFetching] = useState(false);
  const items = list?.items ?? null;
  const [problem, setProblem] = useState<"not_configured" | string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let live = true;
    api
      .media(page, PAGE_SIZE)
      .then((next) => {
        if (!live) return;
        const lastPage = Math.max(1, Math.ceil(next.total / PAGE_SIZE));
        if (page > lastPage) setPage(lastPage);
        else {
          setList(next);
          setProblem(null);
        }
        setFetching(false);
      })
      .catch((error) => {
        if (!live) return;
        setFetching(false);
        setProblem(error instanceof ApiError && error.code === "media_not_configured" ? "not_configured" : error instanceof Error ? error.message : "Could not load images.");
      });
    return () => {
      live = false;
    };
  }, [attempt, page]);

  async function upload(files: FileList | File[]) {
    const list = [...files];
    if (!list.length) return;
    setBusy(true);
    let last: string | null = null;
    try {
      for (const [position, file] of list.entries()) {
        if (list.length > 1) setProgress(`Uploading photo ${position + 1} of ${list.length}…`);
        const prepared = await prepareImage(file);
        const result = await api.uploadMedia(prepared.blob, prepared.name);
        localPreviews.set(result.url, URL.createObjectURL(prepared.blob));
        last = result.url;
        if (result.existed) toast.info(`${file.name} was already uploaded, so nothing changed.`);
        else toast.success(`Uploaded ${file.name} (${kb(result.size)}). It appears on the website after the next site deployment.`);
      }
      // New photos are listed first, so go back to the first page to show them.
      setPage(1);
      setAttempt((n) => n + 1);
      if (last && onSelect && list.length === 1) onSelect(last);
    } catch (error) {
      toast.error(
        error instanceof ApiError && error.code === "unsupported_type"
          ? "That file is not a JPG, PNG or WebP image."
          : error instanceof ApiError && error.code === "storage_unavailable"
            ? "The image store did not accept the upload. Try again in a moment."
            : error instanceof Error
              ? error.message
              : "Upload failed.",
      );
    } finally {
      setBusy(false);
      setProgress(null);
      if (input.current) input.current.value = "";
    }
  }

  if (problem === "not_configured") {
    return (
      <Alert>
        <AlertTitle>Photo uploads are switched off</AlertTitle>
        <AlertDescription>Ask your web developer to turn them on. Until then, photos already on the website keep working.</AlertDescription>
      </Alert>
    );
  }

  // On the Images page the dropzone stays put, the photos scroll and the pager is pinned below (Ebee list-page pattern).
  // Inside the photo picker dialog the dialog itself scrolls, so everything just flows.
  const pinned = !onSelect;
  const pager = list && list.total > list.pageSize && (
    <Pager
      page={list.page}
      pageSize={list.pageSize}
      total={list.total}
      noun="photos"
      busy={fetching}
      onPage={(next) => {
        setFetching(true);
        setPage(next);
      }}
    />
  );
  return (
    <div className={pinned ? "flex h-full min-h-0 flex-col gap-4" : "grid gap-4"}>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void upload(e.dataTransfer.files);
        }}
        className={`grid shrink-0 justify-items-center gap-2 rounded-lg border-2 border-dashed p-6 text-center transition-colors ${dragging ? "border-primary bg-accent" : "border-input"}`}
      >
        <Upload className="size-6 text-muted-foreground" aria-hidden="true" />
        <p className="text-sm">Drag photos here, or</p>
        <Button type="button" variant="outline" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? <Loader2 className="animate-spin" /> : <Upload />} {busy ? (progress ?? "Uploading…") : "Choose photos"}
        </Button>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple={!onSelect} hidden aria-label="Choose photos to upload" onChange={(e) => e.target.files && void upload(e.target.files)} />
        <p className="text-xs text-muted-foreground">JPG, PNG or WebP. Photos are resized to fit the website automatically.</p>
      </div>

      {problem ? (
        <Alert variant="destructive">
          <AlertTitle>Could not load the image library</AlertTitle>
          <AlertDescription className="grid gap-3">
            {problem}
            <Button variant="outline" className="justify-self-start text-foreground" onClick={() => setAttempt((n) => n + 1)}>
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : !items ? (
        <Skeleton className="h-40 w-full" aria-label="Loading images" />
      ) : items.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">No uploaded images yet.</p>
      ) : (
        <>
        <div className={pinned ? "min-h-0 flex-1 overflow-y-auto overscroll-contain" : undefined}>
        <ul className={`grid grid-cols-2 gap-3 transition-opacity sm:grid-cols-3 md:grid-cols-4 ${fetching ? "opacity-60" : ""}`} aria-busy={fetching}>
          {items.map((item) => {
            const body = (
              <>
                <Thumb url={item.url} className="aspect-[4/3] w-full rounded-md" />
                <span className="mt-1 block truncate text-xs">{item.name}</span>
                <span className="block text-xs text-muted-foreground">{kb(item.size)}</span>
              </>
            );
            return (
              <li key={item.name}>
                {onSelect ? (
                  <button type="button" onClick={() => onSelect(item.url)} className="w-full rounded-md p-1 text-left hover:bg-accent focus-visible:bg-accent" aria-label={`Use ${item.name}`}>
                    {body}
                  </button>
                ) : (
                  <div className="p-1">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
        </div>
        {pager && <div className={pinned ? "shrink-0 border-t bg-background pt-3" : undefined}>{pager}</div>}
        </>
      )}
    </div>
  );
}
