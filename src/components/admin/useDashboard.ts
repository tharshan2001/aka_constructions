"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, type BackupStatus, type ContentList, type ChannelCount, type Lead, type LeadCounts } from "@/lib/admin-api";
import { SECTIONS, type Section } from "./nav";

export type LastPublish = { at: string; by: string } | null | undefined;

export type Dashboard = {
  /** The newest few requests (new first), for the overview. The full list lives on the Quote requests page. */
  leads: Lead[] | null;
  leadCounts: LeadCounts | null;
  /** Quote requests of the last 30 days by how the visitor found the site. null while loading. */
  sources: ChannelCount[] | null;
  content: ContentList | null;
  lastPublish: LastPublish;
  backup: BackupStatus | null | undefined;
  /** Sections saved after the last publish: what the public site is still missing. */
  pending: Section[];
  setBackup: (status: BackupStatus) => void;
  setLastPublish: (last: { at: string; by: string }) => void;
  /** Fetches the summary again, for example after a save. */
  reload: () => void;
};

/** Light summary data for the sidebar badges and the overview. Failures stay quiet: each panel reports its own errors. */
export function useDashboard(enabled: boolean): Dashboard {
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [leadCounts, setLeadCounts] = useState<LeadCounts | null>(null);
  const [sources, setSources] = useState<ChannelCount[] | null>(null);
  const [content, setContent] = useState<ContentList | null>(null);
  const [lastPublish, setLastPublish] = useState<LastPublish>(undefined);
  const [backup, setBackup] = useState<Dashboard["backup"]>(undefined);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let live = true;
    api
      .leads({ page: 1, pageSize: 5 })
      .then((v) => {
        if (!live) return;
        setLeads(v.items);
        setLeadCounts(v.counts);
      })
      .catch(() => {});
    api.leadSources().then((v) => live && setSources(v.items)).catch(() => {});
    api.listContent().then((v) => live && setContent(v)).catch(() => {});
    api.lastPublish().then((v) => live && setLastPublish(v)).catch(() => {});
    api.backupStatus().then((v) => live && setBackup(v)).catch(() => {});
    return () => {
      live = false;
    };
  }, [enabled, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  const pending = useMemo(() => {
    if (!content) return [];
    const since = lastPublish ? new Date(lastPublish.at).getTime() : 0;
    const names = content.filter((c) => c.source === "database" && c.updatedAt && new Date(c.updatedAt).getTime() > since).map((c) => c.name);
    return SECTIONS.filter((s) => names.includes(s.name)).map((s) => s.name);
  }, [content, lastPublish]);

  return { leads, leadCounts, sources, content, lastPublish, backup, pending, setBackup, setLastPublish, reload };
}
