"use client";

import { useEffect, useState } from "react";
import { api, type BackupStatus, type ContentList, type Lead } from "@/lib/admin-api";

export type Dashboard = {
  leads: Lead[] | null;
  content: ContentList | null;
  lastPublish: { at: string; by: string } | null | undefined;
  backup: BackupStatus | null | undefined;
  setBackup: (status: BackupStatus) => void;
};

/** Light summary data for the sidebar badge and the overview. Failures stay quiet: each panel reports its own errors. */
export function useDashboard(enabled: boolean): Dashboard {
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [content, setContent] = useState<ContentList | null>(null);
  const [lastPublish, setLastPublish] = useState<Dashboard["lastPublish"]>(undefined);
  const [backup, setBackup] = useState<Dashboard["backup"]>(undefined);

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
  }, [enabled]);

  return { leads, content, lastPublish, backup, setBackup };
}
