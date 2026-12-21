"use client";

import { useEffect, useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "./PageHeader";
import { api, type Lead } from "@/lib/admin-api";

const STATUSES: Lead["status"][] = ["new", "contacted", "closed"];

function StatusSelect({ lead, onChange }: { lead: Lead; onChange: (status: Lead["status"]) => void }) {
  return (
    <Select value={lead.status} onValueChange={(v) => onChange(v as Lead["status"])}>
      <SelectTrigger className="w-32" aria-label={`Status for ${lead.name}`}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {STATUSES.map((s) => (
          <SelectItem key={s} value={s} className="capitalize">
            {s}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function LeadsPanel() {
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    api
      .leads()
      .then((items) => {
        if (!live) return;
        setLeads(items);
        setError(null);
      })
      .catch((e) => live && setError(e instanceof Error ? e.message : "Could not load quote requests."));
    return () => {
      live = false;
    };
  }, [attempt]);
  const load = () => setAttempt((n) => n + 1);

  async function setStatus(lead: Lead, status: Lead["status"]) {
    const before = leads;
    setLeads((all) => all?.map((l) => (l.id === lead.id ? { ...l, status } : l)) ?? null);
    try {
      await api.setLeadStatus(lead.id, status);
    } catch {
      setLeads(before);
      toast.error("Could not update that request.");
    }
  }

  if (error) {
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
  if (!leads) return <Skeleton className="h-64 w-full" aria-label="Loading" />;

  const fresh = leads.filter((l) => l.status === "new").length;
  return (
    <div>
      <PageHeader
        title="Quote requests"
        description={`${leads.length} request${leads.length === 1 ? "" : "s"}, ${fresh} new. Requests are deleted automatically after 12 months.`}
      >
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => api.exportLeads().catch((e) => toast.error(e instanceof Error ? e.message : "Export failed."))} disabled={leads.length === 0}>
            <Download /> Export CSV
          </Button>
          <Button variant="outline" size="sm" onClick={load}>
            <RefreshCw /> Refresh
          </Button>
        </div>
      </PageHeader>
      {leads.length === 0 ? (
        <p className="rounded-lg border bg-card p-10 text-center text-sm text-muted-foreground">No quote requests yet. They appear here when someone fills in the quote form.</p>
      ) : (
        <>
        <ul className="grid gap-3 md:hidden">
          {leads.map((lead) => (
            <li key={lead.id} className="grid gap-3 rounded-lg border bg-card p-4">
              <div>
                <p className="font-medium">{lead.name}</p>
                <a className="text-primary underline-offset-4 hover:underline" href={`tel:${lead.phone.replace(/[^\d+]/g, "")}`}>
                  {lead.phone}
                </a>
                <p className="mt-1 text-sm text-muted-foreground">
                  {lead.service}
                  {lead.interest ? ` · ${lead.interest}` : ""}
                </p>
                <p className="text-xs text-muted-foreground">{new Date(lead.createdAt).toLocaleString()}</p>
              </div>
              <StatusSelect lead={lead} onChange={(status) => setStatus(lead, status)} />
            </li>
          ))}
        </ul>
        <div className="hidden rounded-lg border bg-card md:block">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Received</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Service</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {leads.map((lead) => (
                <TableRow key={lead.id}>
                  <TableCell className="whitespace-nowrap">{new Date(lead.createdAt).toLocaleString()}</TableCell>
                  <TableCell className="font-medium">{lead.name}</TableCell>
                  <TableCell>
                    <a className="text-primary underline-offset-4 hover:underline" href={`tel:${lead.phone.replace(/[^\d+]/g, "")}`}>
                      {lead.phone}
                    </a>
                  </TableCell>
                  <TableCell>
                    {lead.service}
                    {lead.interest ? <span className="block text-muted-foreground">{lead.interest}</span> : null}
                  </TableCell>
                  <TableCell>
                    <StatusSelect lead={lead} onChange={(status) => setStatus(lead, status)} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        </>
      )}
    </div>
  );
}
