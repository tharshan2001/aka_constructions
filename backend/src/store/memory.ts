import { ConflictError, type ContentDoc, type Lead, type Store } from "./types";

/** In-memory store for tests and local dev (STORE=memory). Data is lost on restart. */
export class MemoryStore implements Store {
  leads: Lead[] = [];
  content = new Map<string, ContentDoc>();
  revisions: ContentDoc[] = [];

  async ping() {}
  async ensureIndexes() {}
  async addLead(lead: Lead) {
    this.leads.push({ ...lead, id: String(this.leads.length + 1) });
  }
  async listLeads(limit: number) {
    return [...this.leads].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, limit);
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
  async countRecentLeads(ipHash: string, since: Date) {
    return this.leads.filter((l) => l.ipHash === ipHash && l.createdAt >= since).length;
  }
  async hasRecentLead(phone: string, since: Date) {
    return this.leads.some((l) => l.phone === phone && l.createdAt >= since);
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
  async listRevisions(name: string, limit: number) {
    return this.revisions.filter((r) => r.name === name).reverse().slice(0, limit);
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
