"use client";

import { useState } from "react";
import { AlertTriangle, ArrowRight, DatabaseBackup, Inbox, Loader2, PencilLine, Rocket } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/admin-api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { SECTIONS, hrefFor } from "./nav";
import type { Dashboard } from "./useDashboard";

function Stat({ icon: Icon, label, value, hint, loading }: { icon: typeof Inbox; label: string; value: string; hint: string; loading: boolean }) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
        <CardDescription>{label}</CardDescription>
        <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
      </CardHeader>
      <CardContent>
        {loading ? <Skeleton className="h-8 w-20" /> : <p className="text-2xl font-bold tracking-tight">{value}</p>}
        <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}

const DAY = 24 * 60 * 60 * 1000;

function BackupCard({ data }: { data: Dashboard }) {
  const { backup, setBackup } = data;
  const [busy, setBusy] = useState(false);
  const [now] = useState(() => Date.now());
  const age = backup ? now - new Date(backup.at).getTime() : Infinity;
  // A backup that quietly stopped running is the usual way backups fail, so make staleness loud.
  const problem = backup === undefined ? null : !backup ? "No backup has run yet." : backup.result === "failed" ? `The last backup failed: ${backup.detail}` : backup.result === "not_configured" ? "Backup storage is not set up yet." : age > 2 * DAY ? "The last backup is more than 2 days old." : null;

  async function runNow() {
    setBusy(true);
    try {
      const status = await api.runBackup();
      setBackup(status);
      toast.success(status.detail);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Backup failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className={problem ? "border-destructive/50" : undefined}>
      <CardHeader className="flex-row items-start justify-between gap-2 space-y-0">
        <div className="grid gap-1.5">
          <CardTitle className="flex items-center gap-2 text-base">
            {problem ? <AlertTriangle className="size-4 text-destructive" aria-hidden="true" /> : <DatabaseBackup className="size-4 text-muted-foreground" aria-hidden="true" />}
            Content backup
          </CardTitle>
          <CardDescription>A copy of your saved content is stored in the project history every night.</CardDescription>
        </div>
        <Button variant="outline" size="sm" onClick={runNow} disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : null} Back up now
        </Button>
      </CardHeader>
      <CardContent className="text-sm">
        {backup === undefined ? <Skeleton className="h-5 w-48" /> : problem ? <p role="alert" className="text-destructive">{problem}</p> : <p className="text-muted-foreground">Last backup {new Date(backup!.at).toLocaleString()}. {backup!.detail}</p>}
      </CardContent>
    </Card>
  );
}

export function Overview({ data, email }: { data: Dashboard; email: string }) {
  const { leads, content, lastPublish } = data;
  const fresh = leads?.filter((l) => l.status === "new").length ?? 0;
  const edited = content?.filter((c) => c.source === "database").length ?? 0;
  const recent = leads?.slice(0, 5) ?? [];

  return (
    <div className="grid gap-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Welcome back</h2>
        <p className="text-sm text-muted-foreground">Signed in as {email}. Here is where things stand.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Stat icon={Inbox} label="New quote requests" value={String(fresh)} hint={leads ? `${leads.length} in total` : "Loading"} loading={!leads} />
        <Stat icon={PencilLine} label="Sections edited" value={content ? `${edited} of ${SECTIONS.length}` : ""} hint="Sections you have changed from the original" loading={!content} />
        <Stat
          icon={Rocket}
          label="Last published"
          value={lastPublish === undefined ? "" : lastPublish ? new Date(lastPublish.at).toLocaleDateString() : "Never"}
          hint={lastPublish ? `By ${lastPublish.by}` : "Press Publish to update the website"}
          loading={lastPublish === undefined}
        />
      </div>

      <BackupCard data={data} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-2 space-y-0">
            <div className="grid gap-1.5">
              <CardTitle className="text-base">Recent quote requests</CardTitle>
              <CardDescription>The latest people who asked for a quote.</CardDescription>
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
                  <li key={lead.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{lead.name}</span>
                      <span className="block truncate text-muted-foreground">
                        {lead.service} · {new Date(lead.createdAt).toLocaleDateString()}
                      </span>
                    </span>
                    <Badge variant={lead.status === "new" ? "default" : "secondary"} className="capitalize">
                      {lead.status}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Edit the website</CardTitle>
            <CardDescription>Pick a section. Changes go live when you press Publish.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-1">
            {SECTIONS.map(({ name, title, description, icon: Icon }) => (
              <a key={name} href={hrefFor({ kind: "content", name })} className="group flex min-w-0 items-center gap-3 rounded-md p-2 hover:bg-accent">
                <span className="grid size-9 shrink-0 place-items-center rounded-md bg-secondary text-primary">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{title}</span>
                  <span className="block truncate text-xs text-muted-foreground">{description}</span>
                </span>
                <ArrowRight className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden="true" />
              </a>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
