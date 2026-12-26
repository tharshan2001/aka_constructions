/** Where a request has got to. "closed" is for work that did not go ahead. */
export const LEAD_STATUSES = ["new", "contacted", "quoted", "won", "closed"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];
/** Finished either way: never listed as "call today". */
export const DONE_STATUSES: LeadStatus[] = ["won", "closed"];
export const noLeads = () => Object.fromEntries(LEAD_STATUSES.map((s) => [s, 0])) as Record<LeadStatus, number>;

export type LeadNote = { at: Date; by: string; text: string };
export const MAX_LEAD_NOTES = 100;

/** What an editor can change on a request. `remindOn: null` clears the reminder. */
export type LeadPatch = { status?: LeadStatus; note?: string; remindOn?: string | null };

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
  status: LeadStatus;
  /** The single note kept before `notes` existed. Still shown, and can be cleared. */
  note?: string;
  /** What was said, newest first. */
  notes?: LeadNote[];
  /** Calendar day (YYYY-MM-DD) to call this person again. */
  remindOn?: string | null;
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
  /** One page of leads, new ones first and then newest first; `status` and `search` narrow it. `total` counts every match. */
  listLeadsPage(opts: { status?: LeadStatus; search?: string; skip: number; limit: number }): Promise<{ items: Lead[]; total: number }>;
  /** People to call on `day` (YYYY-MM-DD), longest wait first: reminders that are due, and new requests with no later reminder. */
  listLeadsToCall(day: string, limit: number): Promise<{ items: Lead[]; total: number }>;
  getLead(id: string): Promise<Lead | null>;
  countLeadsByStatus(): Promise<Record<LeadStatus, number>>;
  /** Requests received since a date, grouped by channel (blank or missing counts as "unknown"), biggest first. */
  countLeadsByChannel(since: Date): Promise<{ channel: string; count: number }[]>;
  /** Returns false when no lead has that id. */
  /** Applies only the fields given. False when there is no such request. */
  updateLead(id: string, patch: LeadPatch): Promise<boolean>;
  addLeadNote(id: string, note: LeadNote): Promise<boolean>;
  removeLeadNote(id: string, at: Date): Promise<boolean>;
  /** Returns false when no lead has that id. */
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

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Patterns for a typed search: plain text matches the name or the job; something that looks like a phone number matches
 * however either side was written, so "077 123" and "+94 77 123" both find 077-1234567.
 */
export function leadSearch(typed: string): { text: string; phone: string | null } {
  const text = typed.trim();
  const digits = /^[+\d\s().-]+$/.test(text) ? text.replace(/\D/g, "").replace(/^(94|0)/, "") : "";
  return { text: escapeRegex(text), phone: digits.length >= 2 ? digits.split("").join("\\D*") : null };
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
