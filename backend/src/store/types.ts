export type Lead = {
  /** Set by the store when reading. Not present on a lead that is being added. */
  id?: string;
  name: string;
  phone: string;
  service: string;
  interest: string;
  source: string;
  /** How the visitor found the site ("google", "facebook", a utm_source tag, "direct"). Missing on older requests. */
  channel?: string;
  campaign?: string;
  /** Salted hash of the visitor IP. The raw IP is never stored. */
  ipHash: string;
  status: "new" | "contacted" | "closed";
  /** Free-text note an editor keeps about the request ("called Tuesday, wants a quote by Friday"). */
  note?: string;
  createdAt: Date;
};

export type ContentDoc = {
  name: string;
  data: unknown;
  updatedAt: Date;
  updatedBy: string;
};

export type MediaKind = "webp" | "jpg" | "png";
/** An uploaded picture. The name is the id: `<slug>-<hash>.<type>`, so the same bytes always get the same name. */
export type MediaFile = { name: string; type: MediaKind; size: number; data: Uint8Array; createdAt: Date; createdBy: string };
export type MediaInfo = Omit<MediaFile, "data">;

/** A password an editor chose in the dashboard. It replaces the one in ADMIN_USERS for as long as `seed` still matches that entry. */
export type Credential = { email: string; entry: string; seed: string; changedAt: Date };

/**
 * Everything the API needs from a database. The Worker only talks to this interface, so the
 * backend can be swapped (Mongo -> D1) without touching routes. See docs/backend-plan.md R1/R14.
 */
export interface Store {
  ping(): Promise<void>;
  ensureIndexes(): Promise<void>;
  addLead(lead: Lead): Promise<void>;
  listLeads(limit: number): Promise<Lead[]>;
  /** One page of leads, new ones first and then newest first; `status` narrows to one status. `total` counts every match. */
  listLeadsPage(opts: { status?: Lead["status"]; skip: number; limit: number }): Promise<{ items: Lead[]; total: number }>;
  countLeadsByStatus(): Promise<Record<Lead["status"], number>>;
  /** Requests received since a date, grouped by channel (blank or missing counts as "unknown"), biggest first. */
  countLeadsByChannel(since: Date): Promise<{ channel: string; count: number }[]>;
  /** Returns false when no lead has that id. */
  updateLeadStatus(id: string, status: Lead["status"]): Promise<boolean>;
  /** Returns false when no lead has that id. */
  updateLeadNote(id: string, note: string): Promise<boolean>;
  countLeadsSince(since: Date): Promise<number>;
  countRecentLeads(ipHash: string, since: Date): Promise<number>;
  hasRecentLead(phone: string, since: Date): Promise<boolean>;
  /** Sign-in rate limiting. `key` is a salted hash (of an IP or an email), never the raw value. Old rows expire by themselves. */
  recordLoginFailure(key: string, at: Date): Promise<void>;
  countLoginFailures(key: string, since: Date): Promise<number>;
  getCredential(email: string): Promise<Credential | null>;
  /** Saves a new password hash and cancels every reset link the editor still has. */
  setCredential(credential: Credential): Promise<void>;
  /** Stores the hash of a reset link's token, never the token itself. Also clears out expired ones. */
  addResetToken(tokenHash: string, email: string, expiresAt: Date): Promise<void>;
  /** Uses up a reset link: returns its email once, and null when it is unknown, expired or already used. */
  takeResetToken(tokenHash: string, now: Date): Promise<string | null>;
  /** Saves a picture. Returns false (and changes nothing) when a picture with that name already exists. */
  putMedia(file: MediaFile): Promise<boolean>;
  getMedia(name: string): Promise<MediaFile | null>;
  /** Newest first, without the picture bytes. */
  listMedia(skip: number, limit: number): Promise<{ items: MediaInfo[]; total: number }>;
  getContent(name: string): Promise<ContentDoc | null>;
  /** Optimistic lock: fails with ConflictError if expectedUpdatedAt no longer matches. Keeps a revision. */
  putContent(name: string, data: unknown, by: string, expectedUpdatedAt: Date | null): Promise<ContentDoc>;
  /** Newest first. `skip` pages through older versions. */
  listRevisions(name: string, limit: number, skip?: number): Promise<ContentDoc[]>;
  countRevisions(name: string): Promise<number>;
  getRevision(name: string, updatedAt: Date): Promise<ContentDoc | null>;
  /** Everything editors saved, for backups: current content plus the newest revisions of each section. Internal "_" records are left out. */
  exportAll(revisionsPerName: number): Promise<{ content: ContentDoc[]; revisions: ContentDoc[] }>;
  /** Round-trip timings for the go/no-go spike (docs/backend-plan.md section 5). */
  spike(): Promise<Record<string, number>>;
  close(): Promise<void>;
}

export class ConflictError extends Error {
  constructor(name: string) {
    super(`Content "${name}" was changed by someone else. Reload and try again.`);
    this.name = "ConflictError";
  }
}

/** Turns raw channel counts into the final list: blank becomes "unknown", duplicates merge, biggest first. */
export function tidyChannels(rows: { channel: string | null | undefined; count: number }[]) {
  const merged = new Map<string, number>();
  for (const { channel, count } of rows) {
    const key = channel && channel.trim() ? channel : "unknown";
    merged.set(key, (merged.get(key) ?? 0) + count);
  }
  return [...merged].map(([channel, count]) => ({ channel, count })).sort((a, b) => b.count - a.count || a.channel.localeCompare(b.channel));
}
