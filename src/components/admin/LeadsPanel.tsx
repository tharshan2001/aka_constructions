"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { LeadDetail } from "./LeadDetail";
import { PageFrame } from "./PageHeader";
import { Pager } from "./Pager";
import { LeadTag, changeLead, jobLine } from "./lead-parts";
import { STATUSES, STATUS_LABEL, dateTime, timeAgo } from "./format";
import { hrefFor } from "./nav";
import { api, ApiError, type Lead, type LeadCounts, type LeadPatch, type LeadStatus, type Page } from "@/lib/admin-api";

type Filter = "all" | LeadStatus;
const PAGE_SIZE = 20;
type Loaded = Page<Lead> & { counts: LeadCounts };

const WIDE = "(min-width: 1024px)";
/** Wide enough to show the list and a request side by side. */
const useSideBySide = () =>
  useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(WIDE);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(WIDE).matches,
    () => true,
  );

export function LeadsPanel({ id, onChanged }: { id?: string; onChanged: () => void }) {
  const [data, setData] = useState<Loaded | null>(null);
  // Every request seen so far, so the open one stays put when a change moves it out of the list.
  const [seen, setSeen] = useState<Record<string, Lead>>({});
  const [missing, setMissing] = useState<{ id: string; message: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [typed, setTyped] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [fetching, setFetching] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const sideBySide = useSideBySide();

  // Search once typing pauses, not on every key.
  useEffect(() => {
    if (typed.trim() === search) return;
    const timer = setTimeout(() => {
      setFetching(true);
      setPage(1);
      setSearch(typed.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [typed, search]);

  // The server does the filtering and slicing; the previous page stays on screen while the next one loads.
  useEffect(() => {
    let live = true;
    api
      .leads({ page, pageSize: PAGE_SIZE, status: filter, search })
      .then((next) => {
        if (!live) return;
        const lastPage = Math.max(1, Math.ceil(next.total / PAGE_SIZE));
        // The last request on a page moved to another stage: step back to a page that still exists.
        if (page > lastPage) setPage(lastPage);
        else {
          setData(next);
          setSeen((all) => ({ ...all, ...Object.fromEntries(next.items.map((l) => [l.id, l])) }));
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
  }, [attempt, page, filter, search]);

  const load = () => {
    setFetching(true);
    setAttempt((n) => n + 1);
  };

  // A request opened from the overview may not be on this page of the list.
  const known = !id || !!seen[id];
  const loaded = data !== null;
  useEffect(() => {
    if (known || !loaded || !id) return;
    let live = true;
    api
      .lead(id)
      .then((lead) => live && setSeen((all) => ({ ...all, [lead.id]: lead })))
      .catch((e) => live && setMissing({ id, message: e instanceof ApiError && e.status === 404 ? "This request no longer exists." : "Could not open this request. Try again." }));
    return () => {
      live = false;
    };
  }, [id, known, loaded]);

  const change = (lead: Lead, part: Partial<Lead>) => {
    setSeen((all) => ({ ...all, [lead.id]: { ...(all[lead.id] ?? lead), ...part } }));
    setData((d) => (d ? { ...d, items: d.items.map((l) => (l.id === lead.id ? { ...l, ...part } : l)) } : d));
  };
  const patch = (lead: Lead, next: LeadPatch, message: string) => {
    // Pin the open request in the address first: the list may reorder, and the first one is only shown by default.
    if (!id) window.location.replace(hrefFor({ kind: "leads", id: lead.id }));
    void changeLead(lead, next, message, (part) => change(lead, part), () => {
      onChanged();
      load();
    });
  };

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
  const openId = id ?? (sideBySide ? shown[0]?.id : undefined);
  const open = openId ? seen[openId] : undefined;
  const onlyDetail = !sideBySide && !!id;

  const download = () => {
    toast.promise(api.exportLeads(), { loading: "Preparing the spreadsheet…", success: "Spreadsheet downloaded.", error: (e) => (e instanceof Error ? e.message : "Download failed.") });
  };

  const list = (
    <div className="min-w-0">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input type="search" value={typed} onChange={(e) => setTyped(e.target.value)} maxLength={80} placeholder="Search name, phone or job" aria-label="Search requests" className="h-11 bg-card pl-9 sm:h-10" />
      </div>
      <div className="my-3 flex flex-wrap gap-1.5" role="group" aria-label="Show">
        {(["all", ...STATUSES] as Filter[]).map((f) => (
          <Button
            key={f}
            type="button"
            size="sm"
            variant="outline"
            aria-pressed={filter === f}
            className="min-h-11 px-2.5 aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background sm:min-h-8"
            onClick={() => {
              if (f === filter) return;
              setFetching(true);
              setPage(1);
              setFilter(f);
            }}
          >
            {f === "all" ? "All" : STATUS_LABEL[f]} <span className="tabular-nums opacity-75">{counts[f] ?? 0}</span>
          </Button>
        ))}
      </div>
      {error && (
        <p role="alert" className="mb-3 text-sm text-destructive">
          {error} The list may be out of date.
        </p>
      )}
      <div className={`overflow-hidden rounded-lg border bg-card transition-opacity ${fetching ? "opacity-60" : ""}`} aria-busy={fetching}>
        {shown.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">{search ? `Nothing matches “${search}”.` : "Nothing at this stage."}</p>
        ) : (
          <ul className="divide-y">
            {shown.map((lead) => (
              <li key={lead.id}>
                <a
                  href={hrefFor({ kind: "leads", id: lead.id })}
                  aria-current={lead.id === openId ? "true" : undefined}
                  className={`block px-4 py-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${lead.id === openId ? "bg-orange-50" : "hover:bg-accent"}`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{lead.name}</span>
                    <LeadTag lead={lead} />
                  </span>
                  <span className="mt-0.5 block truncate text-muted-foreground">{jobLine(lead)}</span>
                  <time dateTime={lead.createdAt} title={dateTime(lead.createdAt)} className="block text-muted-foreground">
                    {timeAgo(lead.createdAt)}
                  </time>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
      {data.total > data.pageSize && (
        <div className="mt-3">
          <Pager
            page={data.page}
            pageSize={data.pageSize}
            total={data.total}
            noun="requests"
            busy={fetching}
            onPage={(next) => {
              setFetching(true);
              setPage(next);
              document.getElementById("page-scroll")?.scrollTo({ top: 0 });
            }}
          />
        </div>
      )}
      <p className="mt-3 text-sm text-muted-foreground">Requests are deleted after 12 months. Download the spreadsheet to keep them.</p>
    </div>
  );

  const detail = open ? (
    <LeadDetail key={open.id} lead={open} onPatch={(next, message) => patch(open, next, message)} onChanged={(part) => change(open, part)} />
  ) : openId ? (
    missing?.id === openId ? (
      <div className="grid justify-items-start gap-3 rounded-lg border bg-card p-6 text-sm">
        {missing.message}
        <Button asChild variant="outline" size="sm">
          <a href={hrefFor({ kind: "leads" })}>All requests</a>
        </Button>
      </div>
    ) : (
      <Skeleton className="h-64 w-full" aria-label="Loading the request" />
    )
  ) : null;

  return (
    <PageFrame
      title="Quote requests"
      description={counts.all === 0 ? "People who ask for a quote on the website appear here." : "Call new people first."}
      actions={
        onlyDetail ? undefined : (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="min-h-11 sm:min-h-8" onClick={download} disabled={counts.all === 0}>
              <Download /> Download spreadsheet
            </Button>
            <Button variant="outline" size="icon" className="size-11 sm:size-8" onClick={load} disabled={fetching} aria-label="Refresh">
              <RefreshCw className={fetching ? "animate-spin" : undefined} />
            </Button>
          </div>
        )
      }
    >
      {counts.all === 0 ? (
        <p className="rounded-lg border bg-card p-10 text-center text-sm text-muted-foreground">No quote requests yet. They appear here when someone fills in the quote form.</p>
      ) : onlyDetail ? (
        detail
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(17rem,22rem)_minmax(0,1fr)]">
          {list}
          {sideBySide && <div className="sticky top-0">{detail}</div>}
        </div>
      )}
    </PageFrame>
  );
}
