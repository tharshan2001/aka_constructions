"use client";

import { useEffect, useState } from "react";
import { Download, Phone, RefreshCw, StickyNote } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { PageFrame } from "./PageHeader";
import { Pager } from "./Pager";
import { STATUSES, STATUS_LABEL, channelLabel, dateTime, telHref, timeAgo } from "./format";
import { api, type Lead, type LeadCounts, type Page } from "@/lib/admin-api";

const DAY = 24 * 60 * 60 * 1000;

export function CallButton({ lead, className }: { lead: Lead; className?: string }) {
  return (
    <Button asChild variant={lead.status === "new" ? "default" : "outline"} size="sm" className={`min-h-11 sm:min-h-8 ${className ?? ""}`}>
      <a href={telHref(lead.phone)} aria-label={`Call ${lead.name} on ${lead.phone}`}>
        <Phone /> <span className="tabular-nums">{lead.phone}</span>
      </a>
    </Button>
  );
}

function StatusSelect({ lead, onChange }: { lead: Lead; onChange: (status: Lead["status"]) => void }) {
  return (
    <Select value={lead.status} onValueChange={(v) => onChange(v as Lead["status"])}>
      <SelectTrigger className="h-11 w-36 sm:h-10" aria-label={`Status for ${lead.name}`}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {STATUSES.map((s) => (
          <SelectItem key={s} value={s}>
            {STATUS_LABEL[s]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** A short private note per request: "called Tuesday, wants a quote by Friday". */
function LeadNote({ lead, onSaved }: { lead: Lead; onSaved: (note: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(lead.note ?? "");
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      await api.setLeadNote(lead.id, text.trim());
      onSaved(text.trim());
      setEditing(false);
    } catch {
      toast.error("Could not save that note. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!editing) {
    return (
      <Button
        variant="ghost"
        size="sm"
        className="h-auto min-h-11 max-w-56 justify-start whitespace-normal py-1 text-left font-normal text-muted-foreground sm:min-h-8"
        onClick={() => {
          setText(lead.note ?? "");
          setEditing(true);
        }}
        aria-label={`${lead.note ? "Edit" : "Add"} note for ${lead.name}`}
      >
        <StickyNote className="shrink-0" />
        <span className="line-clamp-2">{lead.note || "Add note"}</span>
      </Button>
    );
  }
  return (
    <div className="grid gap-2">
      <Textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={500} rows={3} aria-label={`Note for ${lead.name}`} autoFocus />
      <div className="flex gap-2">
        <Button size="sm" onClick={save} disabled={busy}>
          Save note
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setEditing(false)} disabled={busy}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

type Filter = "all" | Lead["status"];
const PAGE_SIZE = 20;
type Loaded = Page<Lead> & { counts: LeadCounts };

export function LeadsPanel({ onChanged }: { onChanged?: () => void }) {
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [page, setPage] = useState(1);
  const [fetching, setFetching] = useState(false);
  const [now] = useState(() => Date.now());

  const [attempt, setAttempt] = useState(0);
  // The server does the filtering and slicing; the previous page stays on screen while the next one loads.
  useEffect(() => {
    let live = true;
    api
      .leads({ page, pageSize: PAGE_SIZE, status: filter })
      .then((next) => {
        if (!live) return;
        const lastPage = Math.max(1, Math.ceil(next.total / PAGE_SIZE));
        // The last request on a page moved to another status: step back to a page that still exists.
        if (page > lastPage) setPage(lastPage);
        else {
          setData(next);
          setError(null);
        }
        setFetching(false);
      })
      .catch((e) => {
        if (!live) return;
        setError(e instanceof Error ? e.message : "Could not load quote requests.");
        setFetching(false);
      });
    return () => {
      live = false;
    };
  }, [attempt, page, filter]);
  const load = () => {
    setFetching(true);
    setAttempt((n) => n + 1);
  };
  const goPage = (next: number) => {
    setFetching(true);
    setPage(next);
    document.getElementById("page-scroll")?.scrollTo({ top: 0 });
  };
  const changeFilter = (next: Filter) => {
    setFetching(true);
    setPage(1);
    setFilter(next);
  };

  async function setStatus(lead: Lead, status: Lead["status"], undoing = false) {
    const before = data;
    setData((d) => (d ? { ...d, items: d.items.map((l) => (l.id === lead.id ? { ...l, status } : l)) } : d));
    try {
      await api.setLeadStatus(lead.id, status);
      // One toast per request (the id replaces an earlier one), with Undo because a mis-picked status is easy to make.
      if (undoing) toast.dismiss(`lead-${lead.id}`);
      else
        toast.success(`${lead.name} marked as ${STATUS_LABEL[status].toLowerCase()}.`, {
          id: `lead-${lead.id}`,
          action: { label: "Undo", onClick: () => void setStatus({ ...lead, status }, lead.status, true) },
        });
      onChanged?.();
      // Counts, tab membership and the new-first order may all have changed, so fetch this page again.
      load();
    } catch {
      setData(before);
      toast.error(`Could not update ${lead.name}. Nothing changed.`, {
        id: `lead-${lead.id}`,
        duration: 8000,
        action: { label: "Try again", onClick: () => void setStatus(lead, status, undoing) },
      });
    }
  }
  const setNote = (lead: Lead, note: string) => setData((d) => (d ? { ...d, items: d.items.map((l) => (l.id === lead.id ? { ...l, note } : l)) } : d));

  if (error && !data) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Could not load quote requests</AlertTitle>
        <AlertDescription className="grid gap-3">
          {error}
          <Button variant="outline" className="justify-self-start text-foreground" onClick={load}>
            Try again
          </Button>
        </AlertDescription>
      </Alert>
    );
  }
  if (!data) return <Skeleton className="h-64 w-full" aria-label="Loading" />;

  const { counts } = data;
  const shown = data.items;
  const waiting = (lead: Lead) => lead.status === "new" && now - new Date(lead.createdAt).getTime() > DAY;
  const when = (lead: Lead) => (
    <time dateTime={lead.createdAt} title={dateTime(lead.createdAt)} className={waiting(lead) ? "font-medium text-destructive" : undefined}>
      {timeAgo(lead.createdAt, now)}
    </time>
  );

  const filters = (
    <Tabs value={filter} onValueChange={(v) => changeFilter(v as Filter)}>
      <TabsList>
        {(["all", ...STATUSES] as Filter[]).map((f) => (
          <TabsTrigger key={f} value={f} className="min-h-9">
            {f === "all" ? "All" : STATUS_LABEL[f]} <span className="ml-1.5 tabular-nums text-muted-foreground">{counts[f]}</span>
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );

  return (
    <PageFrame
      title="Quote requests"
      description={counts.all === 0 ? "People who ask for a quote on the website appear here." : `${counts.new} new of ${counts.all}. Call new requests first, then mark them as contacted.`}
      actions={
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => {
              const download = api.exportLeads();
              toast.promise(download, { loading: "Preparing the spreadsheet…", success: "Spreadsheet downloaded.", error: (e) => (e instanceof Error ? e.message : "Download failed.") });
            }} disabled={counts.all === 0}>
            <Download /> Download spreadsheet
          </Button>
          <Button variant="outline" size="sm" onClick={load} disabled={fetching}>
            <RefreshCw className={fetching ? "animate-spin" : undefined} /> Refresh
          </Button>
        </div>
      }
      toolbar={counts.all === 0 ? undefined : filters}
      footer={counts.all === 0 || data.total <= data.pageSize ? undefined : <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={goPage} noun="requests" busy={fetching} />}
    >
      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertTitle>Could not refresh</AlertTitle>
          <AlertDescription>{error} The list below may be out of date.</AlertDescription>
        </Alert>
      )}

      {counts.all === 0 ? (
        <p className="rounded-lg border bg-card p-10 text-center text-sm text-muted-foreground">No quote requests yet. They appear here when someone fills in the quote form.</p>
      ) : (
        <>
          <div className={fetching ? "opacity-60 transition-opacity" : "transition-opacity"} aria-busy={fetching}>
            {shown.length === 0 ? (
              <p className="rounded-lg border bg-card p-10 text-center text-sm text-muted-foreground">Nothing here. Every request is in another tab.</p>
            ) : (
              <>
                <ul className="grid gap-3 md:hidden">
                  {shown.map((lead) => (
                    <li key={lead.id} className={`grid gap-3 rounded-lg border p-4 ${lead.status === "new" ? "bg-accent/60" : "bg-card"}`}>
                      <div className="grid gap-1">
                        <p className="font-medium">{lead.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {lead.service}
                          {lead.interest ? ` · ${lead.interest}` : ""}
                        </p>
                        {lead.channel && <p className="text-xs text-muted-foreground">Found us via {channelLabel(lead.channel)}</p>}
                        <p className="text-xs text-muted-foreground">{when(lead)}</p>
                      </div>
                      <CallButton lead={lead} className="justify-self-start" />
                      <StatusSelect lead={lead} onChange={(status) => setStatus(lead, status)} />
                      <LeadNote key={lead.note ?? ""} lead={lead} onSaved={(note) => setNote(lead, note)} />
                    </li>
                  ))}
                </ul>
                {/* The table's own wrapper must not scroll, or the sticky header would stick to it and not to the page body. */}
                <div className="hidden rounded-lg border bg-card md:block [&>div]:overflow-visible">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        {["Received", "Name", "Phone", "Service", "Status", "Note"].map((h) => (
                          <TableHead key={h} className="sticky top-0 z-10 bg-card first:rounded-tl-lg last:rounded-tr-lg">
                            {h}
                          </TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {shown.map((lead) => (
                        <TableRow key={lead.id} className={lead.status === "new" ? "bg-accent/60 hover:bg-accent" : undefined}>
                          <TableCell className="whitespace-nowrap">{when(lead)}</TableCell>
                          <TableCell className="font-medium">{lead.name}</TableCell>
                          <TableCell>
                            <CallButton lead={lead} />
                          </TableCell>
                          <TableCell>
                            {lead.service}
                            {lead.interest ? <span className="block text-muted-foreground">{lead.interest}</span> : null}
                            {lead.channel ? <span className="block text-xs text-muted-foreground">via {channelLabel(lead.channel)}</span> : null}
                          </TableCell>
                          <TableCell>
                            <StatusSelect lead={lead} onChange={(status) => setStatus(lead, status)} />
                          </TableCell>
                          <TableCell className="min-w-44">
                            <LeadNote key={lead.note ?? ""} lead={lead} onSaved={(note) => setNote(lead, note)} />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </>
            )}
          </div>
          <p className="mt-4 text-xs text-muted-foreground">Requests are removed automatically after 12 months. Download the spreadsheet first if you want to keep them.</p>
        </>
      )}
    </PageFrame>
  );
}
