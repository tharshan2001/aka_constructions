import type { Env } from "./env";
import { toBase64 } from "./media";
import type { Store } from "./store";

// A nightly copy of everything editors saved, committed to git so the history is the backup.
// Leads (names and phone numbers) are deliberately NOT included: the repository may be public.
export const BACKUP_PATH = "backups/content.json";
export const REVISIONS_KEPT = 20;
const STATUS = "_backup";

type Row = { data: unknown; updatedAt: Date; updatedBy: string };
export type Snapshot = { version: 1; content: Record<string, Row>; revisions: Record<string, Row[]> };
export type BackupStatus = { at: string; result: "ok" | "failed" | "not_configured"; detail: string; by: string };

export async function buildSnapshot(store: Store): Promise<Snapshot> {
  const { content, revisions } = await store.exportAll(REVISIONS_KEPT);
  const row = (d: { data: unknown; updatedAt: Date; updatedBy: string }): Row => ({ data: d.data, updatedAt: d.updatedAt, updatedBy: d.updatedBy });
  const snapshot: Snapshot = { version: 1, content: {}, revisions: {} };
  // Sorted so an unchanged database produces byte-identical output, and so no commit happens.
  for (const d of [...content].sort((a, b) => a.name.localeCompare(b.name))) snapshot.content[d.name] = row(d);
  for (const d of [...revisions].sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())) (snapshot.revisions[d.name] ??= []).push(row(d));
  return snapshot;
}

export const serializeSnapshot = (snapshot: Snapshot) => `${JSON.stringify(snapshot, null, 2)}\n`;

const configured = (env: Env) => !!(env.GITHUB_REPO && env.GITHUB_MEDIA_TOKEN);
const api = (env: Env, path: string, init: RequestInit = {}) =>
  fetch(`${env.GITHUB_API_URL || "https://api.github.com"}/repos/${env.GITHUB_REPO}/contents/${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${env.GITHUB_MEDIA_TOKEN}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "aka-api",
    },
  });

const decode = (base64: string) => new TextDecoder().decode(Uint8Array.from(atob(base64.replace(/\s/g, "")), (c) => c.charCodeAt(0)));

/** Commits the snapshot when it differs from the last one. Throws on any failure so it is never silent. */
export async function commitSnapshot(env: Env, text: string): Promise<"committed" | "unchanged"> {
  const ref = env.GITHUB_REF || "main";
  const current = await api(env, `${BACKUP_PATH}?ref=${encodeURIComponent(ref)}`);
  let sha: string | undefined;
  if (current.status === 200) {
    const file = (await current.json()) as { sha: string; content: string };
    if (decode(file.content) === text) return "unchanged";
    sha = file.sha;
  } else if (current.status !== 404) {
    throw new Error(`GitHub answered ${current.status} when reading the last backup`);
  }
  const saved = await api(env, BACKUP_PATH, {
    method: "PUT",
    body: JSON.stringify({ message: "Nightly content backup", content: toBase64(new TextEncoder().encode(text)), branch: ref, ...(sha ? { sha } : {}) }),
  });
  if (!saved.ok) throw new Error(`GitHub answered ${saved.status} when saving the backup`);
  return "committed";
}

export async function readBackupStatus(store: Store): Promise<BackupStatus | null> {
  const doc = await store.getContent(STATUS);
  return doc ? (doc.data as BackupStatus) : null;
}

async function recordStatus(store: Store, status: BackupStatus) {
  const previous = await store.getContent(STATUS);
  await store.putContent(STATUS, status, status.by, previous?.updatedAt ?? null).catch(() => {});
}

/** Runs one backup and records the outcome where the dashboard can show it. Never throws. */
export async function runBackup(env: Env, store: Store, by: string): Promise<BackupStatus> {
  const at = new Date().toISOString();
  let status: BackupStatus;
  if (!configured(env)) {
    status = { at, by, result: "not_configured", detail: "Backup storage is not set up (GITHUB_REPO and GITHUB_MEDIA_TOKEN)." };
  } else {
    try {
      const outcome = await commitSnapshot(env, serializeSnapshot(await buildSnapshot(store)));
      status = { at, by, result: "ok", detail: outcome === "committed" ? "Saved a new backup." : "No changes since the last backup." };
    } catch (error) {
      status = { at, by, result: "failed", detail: error instanceof Error ? error.message : "Backup failed." };
    }
  }
  await recordStatus(store, status);
  return status;
}
