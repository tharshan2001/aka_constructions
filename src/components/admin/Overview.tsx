"use client";

import { useState } from "react";
import { AlertTriangle, ArrowRight, DatabaseBackup, Inbox, Loader2, Rocket } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/admin-api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { CallButton, byUrgency } from "./LeadsPanel";
import { PageHeader } from "./PageHeader";
import { PublishDialog } from "./PublishDialog";
import { SECTIONS, hrefFor } from "./nav";
import { STATUS_LABEL, dateTime, nameFromEmail, timeAgo } from "./format";
import type { Dashboard } from "./useDashboard";

const DAY = 24 * 60 * 60 * 1000;

function BackupLine({ data }: { data: Dashboard }) {
  const { backup, setBackup } = data;
  const [busy, setBusy] = useState(false);
  const [now] = useState(() => Date.now());
  const age = backup ? now - new Date(backup.at).getTime() : Infinity;
  // A backup that quietly stopped running is the usual way backups fail, so a real failure is loud. "Never run yet" is just news.
  const problem = !backup ? null : backup.result === "failed" ? `The last backup failed: ${backup.detail}` : backup.result === "not_configured" ? "Backup storage is not set up yet. Ask your web developer." : age > 2 * DAY ? "The last backup is more than 2 days old. Ask your web developer to check it." : null;

  async function runNow() {
    setBusy(true);
    const run = api.runBackup().then((status) => {
      setBackup(status);
      return status;
    });
    toast.promise(run, { loading: "Backing up your content…", success: (status) => status.detail, error: (error) => (error instanceof Error ? error.message : "Backup failed.") });
    await run.catch(() => {});
    setBusy(false);
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm">
      <p className={`flex items-center gap-2 ${problem ? "text-destructive" : "text-muted-foreground"}`} role={problem ? "alert" : undefined}>
        {problem ? <AlertTriangle className="size-4 shrink-0" aria-hidden="true" /> : <DatabaseBackup className="size-4 shrink-0" aria-hidden="true" />}
        {backup === undefined ? "Checking backup…" : problem ?? (backup ? `Content backed up ${timeAgo(backup.at)} (${dateTime(backup.at)}).` : "Content backup has not run yet. It runs every night.")}
      </p>
      <Button variant="outline" size="sm" onClick={runNow} disabled={busy}>
        {busy ? <Loader2 className="animate-spin" /> : null} Back up now
      </Button>
    </div>
  );
}

export function Overview({ data, email }: { data: Dashboard; email: string }) {
  const { leads, content, pending } = data;
  const fresh = leads?.filter((l) => l.status === "new").length ?? 0;
  const recent = [...(leads ?? [])].sort(byUrgency).slice(0, 5);
  const titles = pending.map((name) => SECTIONS.find((s) => s.name === name)?.title ?? name);

  return (
    <div className="grid gap-6">
      <PageHeader title={`Welcome back, ${nameFromEmail(email).split(" ")[0]}`} description="What needs you today." />

      <Card>
        <CardContent className="grid divide-y p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
            <div className="flex min-w-0 items-center gap-3">
              <Inbox className="size-5 shrink-0 text-primary" aria-hidden="true" />
              <div className="text-sm">
                {!leads ? <Skeleton className="h-5 w-48" /> : fresh > 0 ? <><strong className="font-semibold">{fresh} new quote request{fresh === 1 ? "" : "s"}</strong> waiting for a call.</> : "No new quote requests. You are all caught up."}
              </div>
            </div>
            <Button variant={fresh > 0 ? "default" : "outline"} size="sm" asChild>
              <a href={hrefFor({ kind: "leads" })}>
                Open requests <ArrowRight />
              </a>
            </Button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
            <div className="flex min-w-0 items-center gap-3">
              <Rocket className="size-5 shrink-0 text-primary" aria-hidden="true" />
              <div className="text-sm">
                {!content ? <Skeleton className="h-5 w-48" /> : titles.length > 0 ? <><strong className="font-semibold">Unpublished changes:</strong> {titles.join(", ")}.</> : "The website has all your saved changes."}
              </div>
            </div>
            <PublishDialog data={data}>
              <Button variant={titles.length > 0 ? "default" : "outline"} size="sm">
                Publish
              </Button>
            </PublishDialog>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-start justify-between gap-2 space-y-0">
          <div className="grid gap-1.5">
            <CardTitle className="text-base">Newest quote requests</CardTitle>
            <CardDescription>New ones first. Tap a number to call.</CardDescription>
          </div>
          <Button variant="ghost" size="sm" asChild>
            <a href={hrefFor({ kind: "leads" })}>
              View all <ArrowRight />
            </a>
          </Button>
        </CardHeader>
        <CardContent>
          {!leads ? (
            <Skeleton className="h-32 w-full" />
          ) : recent.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No requests yet. They appear here when someone fills in the quote form.</p>
          ) : (
            <ul className="divide-y">
              {recent.map((lead) => (
                <li key={lead.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 font-medium">
                      <span className="truncate">{lead.name}</span>
                      {lead.status === "new" ? <Badge>{STATUS_LABEL.new}</Badge> : <span className="text-xs font-normal text-muted-foreground">{STATUS_LABEL[lead.status]}</span>}
                    </span>
                    <span className="block truncate text-muted-foreground">
                      {lead.service} · <time dateTime={lead.createdAt} title={dateTime(lead.createdAt)}>{timeAgo(lead.createdAt)}</time>
                    </span>
                  </span>
                  <CallButton lead={lead} />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Edit the website</CardTitle>
          <CardDescription>Pick a section. Changes go live when you publish.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-1 sm:grid-cols-2">
          {SECTIONS.map(({ name, title, description, icon: Icon }) => (
            <a
              key={name}
              href={hrefFor({ kind: "content", name })}
              className="group flex min-h-11 min-w-0 items-center gap-3 rounded-md p-2 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-md bg-secondary text-primary">
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-sm font-medium">
                  {title}
                  {pending.includes(name) && <span className="rounded bg-accent px-1.5 text-xs font-medium text-primary">Unpublished</span>}
                </span>
                <span className="block truncate text-xs text-muted-foreground">{description}</span>
              </span>
            </a>
          ))}
        </CardContent>
      </Card>

      <BackupLine data={data} />
    </div>
  );
}
