"use client";

import { useState } from "react";
import { AlertTriangle, Check, ChevronRight, DatabaseBackup, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { api, type Lead } from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageFrame } from "./PageHeader";
import { ContactButtons, LeadTag, changeLead, jobLine } from "./lead-parts";
import { hrefFor } from "./nav";
import { channelLabel, dateTime, timeAgo } from "./format";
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

function CallRow({ lead, onCalled }: { lead: Lead; onCalled: () => void }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
      <a href={hrefFor({ kind: "leads", id: lead.id })} className="group min-w-0 flex-[1_1_14rem] rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-medium group-hover:underline">{lead.name}</span>
          <LeadTag lead={lead} />
        </span>
        <span className="mt-0.5 block text-sm text-muted-foreground">{jobLine(lead)}</span>
      </a>
      <ContactButtons lead={lead}>
        <Button type="button" size="sm" variant="outline" className="min-h-11 flex-1 px-3 sm:min-h-9 sm:flex-none" onClick={onCalled} aria-label={`Mark ${lead.name} as called`}>
          <Check /> Called
        </Button>
      </ContactButtons>
    </li>
  );
}

export function Overview({ data }: { data: Dashboard }) {
  const { toCall, setup } = data;
  // Rows already dealt with here leave at once; the fresh list from the server confirms it a moment later.
  const [handled, setHandled] = useState<string[]>([]);
  const people = (toCall?.items ?? []).filter((lead) => !handled.includes(lead.id));
  const count = Math.max(0, (toCall?.total ?? 0) - ((toCall?.items.length ?? 0) - people.length));

  const called = (lead: Lead) =>
    changeLead(
      lead,
      { status: lead.status === "new" ? "contacted" : lead.status, remindOn: null },
      `${lead.name} is off today's list.`,
      (patch) => setHandled((ids) => (patch.status === lead.status && patch.remindOn === (lead.remindOn ?? null) ? ids.filter((id) => id !== lead.id) : [...ids, lead.id])),
      data.reload,
    );

  const title = data.toCallFailed && !toCall ? "Overview" : !toCall ? "Checking who to call…" : count === 0 ? "Nobody is waiting for a call" : `${count} ${count === 1 ? "person" : "people"} to call today`;

  return (
    <PageFrame title={title} description={count > 1 ? "Longest wait first." : undefined}>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <section aria-label="Who to call" className="overflow-hidden rounded-lg border bg-card">
          {data.toCallFailed && !toCall ? (
            <div className="grid justify-items-start gap-3 p-5 text-sm" role="alert">
              Could not load your call list. Check your connection.
              <Button variant="outline" size="sm" onClick={data.reload}>
                Try again
              </Button>
            </div>
          ) : !toCall ? (
            <div className="grid gap-3 p-4">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : people.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">New quote requests and the reminders you set appear here.</p>
          ) : (
            <ul className="divide-y">
              {people.map((lead) => (
                <CallRow key={lead.id} lead={lead} onCalled={() => void called(lead)} />
              ))}
            </ul>
          )}
          {count > people.length && people.length > 0 && (
            <a href={hrefFor({ kind: "leads" })} className="block border-t p-3 text-center text-sm font-medium text-primary hover:underline">
              See the other {count - people.length}
            </a>
          )}
        </section>

        <div className="grid gap-5">
          {setup && setup.length > 0 && (
            <section aria-labelledby="setup-heading" className="overflow-hidden rounded-lg border bg-card">
              <div className="flex items-baseline justify-between gap-3 px-4 pb-2 pt-4">
                <h2 id="setup-heading" className="font-semibold">
                  Finish your website
                </h2>
                <span className="text-sm text-muted-foreground">{setup.length} left</span>
              </div>
              <ul className="divide-y">
                {setup.map((step) => (
                  <li key={step.id}>
                    <a href={step.href} className="flex min-h-11 items-center gap-3 px-4 py-3 text-sm hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{step.title}</span>
                        <span className="block break-words text-muted-foreground">{step.detail}</span>
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="sources-heading" className="rounded-lg border bg-card p-4">
            <div className="flex items-baseline justify-between gap-3 pb-3">
              <h2 id="sources-heading" className="font-semibold">
                How people found you
              </h2>
              <span className="text-sm text-muted-foreground">Last 30 days</span>
            </div>
            {!data.sources ? (
              <Skeleton className="h-16 w-full" />
            ) : data.sources.length === 0 ? (
              <p className="text-sm text-muted-foreground">No quote requests in the last 30 days.</p>
            ) : (
              <ul className="grid gap-3">
                {data.sources.map(({ channel, count: n }) => (
                  <li key={channel} className="grid gap-1 text-sm">
                    <span className="flex justify-between gap-3">
                      <span className="min-w-0 break-words">{channelLabel(channel)}</span>
                      <span className="font-medium tabular-nums">{n}</span>
                    </span>
                    <span className="h-1.5 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
                      <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.round((n / data.sources![0].count) * 100)}%` }} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
      <div className="mt-6">
        <BackupLine data={data} />
      </div>
    </PageFrame>
  );
}
