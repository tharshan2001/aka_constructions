import { ConflictError, tidyChannels, type ContentDoc, type Credential, type Lead, type MediaFile, type Store } from "./types";

/** In-memory store for tests and local dev (STORE=memory). Data is lost on restart. */
export class MemoryStore implements Store {
  leads: Lead[] = [];
  content = new Map<string, ContentDoc>();
  revisions: ContentDoc[] = [];
  loginFailures: { key: string; at: Date }[] = [];
  media = new Map<string, MediaFile>();
  credentials = new Map<string, Credential>();
  resetTokens = new Map<string, { email: string; expiresAt: Date }>();

  async ping() {}
  async ensureIndexes() {}
  async addLead(lead: Lead) {
    this.leads.push({ ...lead, id: String(this.leads.length + 1) });
  }
  async listLeads(limit: number) {
    return [...this.leads].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, limit);
  }
  async listLeadsPage({ status, skip, limit }: { status?: Lead["status"]; skip: number; limit: number }) {
    const rows = this.leads.filter((l) => !status || l.status === status);
    rows.sort((a, b) => (a.status === "new" ? 0 : 1) - (b.status === "new" ? 0 : 1) || b.createdAt.getTime() - a.createdAt.getTime());
    return { items: rows.slice(skip, skip + limit), total: rows.length };
  }
  async countLeadsByStatus() {
    const counts = { new: 0, contacted: 0, closed: 0 };
    for (const l of this.leads) counts[l.status] += 1;
    return counts;
  }
  async countLeadsByChannel(since: Date) {
    const tally = new Map<string, number>();
    for (const l of this.leads) if (l.createdAt >= since) tally.set(l.channel ?? "", (tally.get(l.channel ?? "") ?? 0) + 1);
    return tidyChannels([...tally].map(([channel, count]) => ({ channel, count })));
  }
  async updateLeadStatus(id: string, status: Lead["status"]) {
    const lead = this.leads.find((l) => l.id === id);
    if (!lead) return false;
    lead.status = status;
    return true;
  }
  async updateLeadNote(id: string, note: string) {
    const lead = this.leads.find((l) => l.id === id);
    if (!lead) return false;
    lead.note = note;
    return true;
  }
  async countLeadsSince(since: Date) {
    return this.leads.filter((l) => l.createdAt >= since).length;
  }
  async countRecentLeads(ipHash: string, since: Date) {
    return this.leads.filter((l) => l.ipHash === ipHash && l.createdAt >= since).length;
  }
  async hasRecentLead(phone: string, since: Date) {
    return this.leads.some((l) => l.phone === phone && l.createdAt >= since);
  }
  async recordLoginFailure(key: string, at: Date) {
    this.loginFailures.push({ key, at });
  }
  async countLoginFailures(key: string, since: Date) {
    return this.loginFailures.filter((f) => f.key === key && f.at >= since).length;
  }
  async getCredential(email: string) {
    return this.credentials.get(email) ?? null;
  }
  async setCredential(credential: Credential) {
    this.credentials.set(credential.email, credential);
    for (const [hash, row] of this.resetTokens) if (row.email === credential.email) this.resetTokens.delete(hash);
  }
  async addResetToken(tokenHash: string, email: string, expiresAt: Date) {
    for (const [hash, row] of this.resetTokens) if (row.expiresAt <= new Date()) this.resetTokens.delete(hash);
    this.resetTokens.set(tokenHash, { email, expiresAt });
  }
  async takeResetToken(tokenHash: string, now: Date) {
    const row = this.resetTokens.get(tokenHash);
    this.resetTokens.delete(tokenHash);
    return row && row.expiresAt > now ? row.email : null;
  }
  async putMedia(file: MediaFile) {
    if (this.media.has(file.name)) return false;
    this.media.set(file.name, { ...file, data: file.data.slice() });
    return true;
  }
  async getMedia(name: string) {
    return this.media.get(name) ?? null;
  }
  async listMedia(skip: number, limit: number) {
    const all = [...this.media.values()].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.name.localeCompare(a.name));
    return { items: all.slice(skip, skip + limit).map(({ data: _data, ...info }) => info), total: all.length };
  }
  async getContent(name: string) {
    return this.content.get(name) ?? null;
  }
  async putContent(name: string, data: unknown, by: string, expected: Date | null) {
    const current = this.content.get(name) ?? null;
    if (current && (!expected || current.updatedAt.getTime() !== expected.getTime())) throw new ConflictError(name);
    if (!current && expected) throw new ConflictError(name);
    if (current) this.revisions.push({ ...current });
    const doc = { name, data, updatedBy: by, updatedAt: new Date(Math.max(Date.now(), (current?.updatedAt.getTime() ?? 0) + 1)) };
    this.content.set(name, doc);
    return doc;
  }
  async listRevisions(name: string, limit: number, skip = 0) {
    return this.revisions.filter((r) => r.name === name).reverse().slice(skip, skip + limit);
  }
  async countRevisions(name: string) {
    return this.revisions.filter((r) => r.name === name).length;
  }
  async getRevision(name: string, updatedAt: Date) {
    return this.revisions.find((r) => r.name === name && r.updatedAt.getTime() === updatedAt.getTime()) ?? null;
  }
  async exportAll(revisionsPerName: number) {
    const content = [...this.content.values()].filter((d) => !d.name.startsWith("_"));
    const revisions = content.flatMap((d) => this.revisions.filter((r) => r.name === d.name).reverse().slice(0, revisionsPerName));
    return { content, revisions };
  }
  async spike() {
    return { connectMs: 0, pingMs: 0, writeMs: 0, readDeleteMs: 0 };
  }
  async close() {}
}
