"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, type Lead } from "@/lib/admin-api";

const STATUSES: Lead["status"][] = ["new", "contacted", "closed"];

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
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {leads.length} request{leads.length === 1 ? "" : "s"}, {fresh} new. Requests are deleted automatically after 12 months.
        </p>
        <Button variant="outline" size="sm" onClick={load}>
          <RefreshCw /> Refresh
        </Button>
      </div>
      {leads.length === 0 ? (
        <p className="rounded-lg border p-8 text-center text-sm text-muted-foreground">No quote requests yet.</p>
      ) : (
        <div className="rounded-lg border">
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
                    <Select value={lead.status} onValueChange={(v) => setStatus(lead, v as Lead["status"])}>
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
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
