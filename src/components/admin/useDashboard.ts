"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, type BackupStatus, type ContentList, type Lead } from "@/lib/admin-api";
import { SECTIONS, type Section } from "./nav";

export type LastPublish = { at: string; by: string } | null | undefined;

export type Dashboard = {
  leads: Lead[] | null;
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
  const [content, setContent] = useState<ContentList | null>(null);
  const [lastPublish, setLastPublish] = useState<LastPublish>(undefined);
  const [backup, setBackup] = useState<Dashboard["backup"]>(undefined);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let live = true;
    api.leads().then((v) => live && setLeads(v)).catch(() => {});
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

  return { leads, content, lastPublish, backup, pending, setBackup, setLastPublish, reload };
}
