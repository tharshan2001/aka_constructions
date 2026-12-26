"use client";

import { useCallback, useEffect, useState } from "react";
import { api, type BackupStatus, type ChannelCount, type Lead, type LeadCounts } from "@/lib/admin-api";
import { localDay } from "./format";
import { setupSteps, type SetupStep } from "./samples";

export type Dashboard = {
  /** Who to call today, longest wait first. The full list lives on the Requests page. null while loading. */
  toCall: { items: Lead[]; total: number } | null;
  toCallFailed: boolean;
  leadCounts: LeadCounts | null;
  /** Quote requests of the last 30 days by how the visitor found the site. null while loading. */
  sources: ChannelCount[] | null;
  /** What the website still needs. null while loading. */
  setup: SetupStep[] | null;
  backup: BackupStatus | null | undefined;
  setBackup: (status: BackupStatus) => void;
  /** Fetches the summary again, for example after a save. */
  reload: () => void;
};

/** Light summary data for the menu badge and the overview. Failures stay quiet, except the call list: an empty one would be misleading. */
export function useDashboard(enabled: boolean): Dashboard {
  const [toCall, setToCall] = useState<Dashboard["toCall"]>(null);
  const [toCallFailed, setToCallFailed] = useState(false);
  const [leadCounts, setLeadCounts] = useState<LeadCounts | null>(null);
  const [sources, setSources] = useState<ChannelCount[] | null>(null);
  const [setup, setSetup] = useState<SetupStep[] | null>(null);
  const [backup, setBackup] = useState<Dashboard["backup"]>(undefined);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let live = true;
    api
      .leadsToCall(localDay())
      .then((v) => {
        if (!live) return;
        setToCall(v);
        setToCallFailed(false);
      })
      .catch(() => live && setToCallFailed(true));
    api.leads({ page: 1, pageSize: 1 }).then((v) => live && setLeadCounts(v.counts)).catch(() => {});
    api.leadSources().then((v) => live && setSources(v.items)).catch(() => {});
    api.backupStatus().then((v) => live && setBackup(v)).catch(() => {});
    Promise.all([api.getContent("settings"), api.getContent("projects"), api.getContent("testimonials")])
      .then(([settings, projects, testimonials]) => live && setSetup(setupSteps(settings, projects, testimonials)))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [enabled, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  return { toCall, toCallFailed, leadCounts, sources, setup, backup, setBackup, reload };
}
