"use client";

import { useState } from "react";
import { ExternalLink, Loader2, Rocket } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { api, ApiError } from "@/lib/admin-api";
import { withBase } from "@/lib/asset";
import { SECTIONS } from "./nav";
import type { Dashboard } from "./useDashboard";

type Notice = { tone: "problem" | "wait"; text: string };

function noticeFor(error: unknown): Notice | null {
  if (error instanceof ApiError && error.code === "cooldown") {
    const minutes = Math.max(1, Math.ceil((error.retryAfterSeconds ?? 300) / 60));
    return { tone: "wait", text: `A publish started a moment ago. You can publish again in about ${minutes} minute${minutes === 1 ? "" : "s"}.` };
  }
  if (error instanceof ApiError && error.code === "publish_not_configured") {
    return { tone: "problem", text: "Publishing is not switched on for this site yet. Ask your web developer to finish the setup." };
  }
  if (error instanceof ApiError && error.code === "build_not_started") {
    return { tone: "problem", text: "The website did not start updating, and nothing changed. Try again in a minute. If it keeps happening, tell your web developer." };
  }
  return null;
}

/** Review what will go live, then publish. Used by the header button and by the Publish page. */
export function PublishDialog({ data, children }: { data: Dashboard; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const titles = data.pending.map((name) => SECTIONS.find((s) => s.name === name)?.title ?? name);

  async function publish() {
    setBusy(true);
    setNotice(null);
    try {
      const result = await api.publish();
      data.setLastPublish({ at: result.startedAt, by: "you" });
      data.reload();
      setOpen(false);
      toast.success("Publishing started. The website updates in a few minutes.");
    } catch (error) {
      const known = noticeFor(error);
      if (known) setNotice(known);
      else toast.error(error instanceof Error ? error.message : "Publish failed.", { duration: 8000, action: { label: "Try again", onClick: () => void publish() } });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setNotice(null);
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Publish to the website?</DialogTitle>
          <DialogDescription>Visitors will see these changes in a few minutes. Your saved text is checked once more before it goes live.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 text-sm">
          {titles.length > 0 ? (
            <div>
              <p className="font-medium">Saved changes waiting to go live</p>
              <ul className="mt-1 list-disc pl-5 text-muted-foreground">
                {titles.map((title) => (
                  <li key={title}>{title}</li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-muted-foreground">No saved text changes are waiting. Publishing now only brings in photos you uploaded since the last publish.</p>
          )}
          <a href={withBase("/")} target="_blank" rel="noreferrer" className="inline-flex w-fit items-center gap-1 text-primary underline-offset-4 hover:underline">
            See the live website first <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
          {notice && (
            <Alert variant={notice.tone === "problem" ? "destructive" : "default"}>
              <AlertTitle>{notice.tone === "problem" ? "Could not publish" : "Please wait a moment"}</AlertTitle>
              <AlertDescription>{notice.text}</AlertDescription>
            </Alert>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={busy}>
            Not yet
          </Button>
          <Button onClick={publish} disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Rocket />} Publish now
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
