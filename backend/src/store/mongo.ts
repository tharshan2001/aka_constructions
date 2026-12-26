import { Binary, MongoClient, ObjectId, type Collection, type Db, type Filter, type MongoClientOptions, type UpdateFilter } from "mongodb";
import { ensureIndexes } from "./indexes.mjs";
import { ConflictError, DONE_STATUSES, MAX_LEAD_NOTES, leadSearch, noLeads, tidyChannels, type ContentDoc, type Credential, type Lead, type LeadNote, type LeadPatch, type LeadStatus, type MediaFile, type Store } from "./types";

type ContentRow = { _id: string; data: unknown; updatedAt: Date; updatedBy: string };
type RevisionRow = { name: string; data: unknown; updatedAt: Date; updatedBy: string; savedAt: Date };

export class MongoStore implements Store {
  private client: MongoClient;
  private db: Db | null = null;

  constructor(uri: string, private dbName = "aka") {
    // One connection per request: Workers cannot reuse sockets across requests (R1).
    this.client = new MongoClient(uri, {
      maxPoolSize: 1,
      minPoolSize: 0,
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
      socketTimeoutMS: 8000,
      // The driver's option type pulls in Node TLS fields that workers-types does not model.
    } as unknown as MongoClientOptions);
  }

  private async database() {
    if (!this.db) {
      await this.client.connect();
      this.db = this.client.db(this.dbName);
    }
    return this.db;
  }
  private async leads(): Promise<Collection<Lead>> {
    return (await this.database()).collection<Lead>("leads");
  }
  private async contentCol(): Promise<Collection<ContentRow>> {
    return (await this.database()).collection<ContentRow>("content");
  }
  private async revisionCol(): Promise<Collection<RevisionRow>> {
    return (await this.database()).collection<RevisionRow>("revisions");
  }

  private async mediaCol(): Promise<Collection<{ _id: string; type: MediaFile["type"]; size: number; data: Binary; createdAt: Date; createdBy: string }>> {
    return (await this.database()).collection("media");
  }
  async putMedia(file: MediaFile) {
    try {
      await (await this.mediaCol()).insertOne({ _id: file.name, type: file.type, size: file.size, data: new Binary(file.data), createdAt: file.createdAt, createdBy: file.createdBy });
      return true;
    } catch (error) {
      if ((error as { code?: number }).code === 11000) return false; // same name, same bytes: already stored
      throw error;
    }
  }
  async getMedia(name: string) {
    const row = await (await this.mediaCol()).findOne({ _id: name });
    if (!row) return null;
    return { name: row._id, type: row.type, size: row.size, data: row.data.buffer.slice(0, row.data.length()), createdAt: row.createdAt, createdBy: row.createdBy };
  }
  async listMedia(skip: number, limit: number) {
    const col = await this.mediaCol();
    const total = await col.countDocuments({});
    const rows = await col.find({}, { projection: { data: 0 } }).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).toArray();
    return { items: rows.map((r) => ({ name: r._id, type: r.type, size: r.size, createdAt: r.createdAt, createdBy: r.createdBy })), total };
  }

  async ping() {
    await (await this.database()).command({ ping: 1 });
  }

  async ensureIndexes() {
    await ensureIndexes(await this.database());
  }

  async addLead(lead: Lead) {
    await (await this.leads()).insertOne({ ...lead });
  }
  async listLeads(limit: number) {
    const rows = await (await this.leads()).find({}).sort({ createdAt: -1 }).limit(limit).toArray();
    return rows.map(({ _id, ...lead }) => ({ ...(lead as Lead), id: String(_id) }));
  }
  async listLeadsPage({ status, search, skip, limit }: { status?: LeadStatus; search?: string; skip: number; limit: number }) {
    const col = await this.leads();
    const filter: Filter<Lead> = status ? { status } : {};
    if (search) {
      const { text, phone } = leadSearch(search);
      const like = { $regex: text, $options: "i" };
      filter.$or = [{ name: like }, { service: like }, { interest: like }, { phone: like }, ...(phone ? [{ phone: { $regex: phone } }] : [])];
    }
    const total = await col.countDocuments(filter);
    // New requests first, then newest. A computed rank keeps this a single indexed-friendly query.
    const rows = await col
      .aggregate([{ $match: filter }, { $addFields: { rank: { $cond: [{ $eq: ["$status", "new"] }, 0, 1] } } }, { $sort: { rank: 1, createdAt: -1, _id: -1 } }, { $skip: skip }, { $limit: limit }])
      .toArray();
    return { items: rows.map(({ _id, rank: _rank, ...lead }) => ({ ...(lead as unknown as Lead), id: String(_id) })), total };
  }
  async listLeadsToCall(day: string, limit: number) {
    const col = await this.leads();
    const filter: Filter<Lead> = {
      $or: [
        { remindOn: { $gt: "", $lte: day }, status: { $nin: DONE_STATUSES } },
        { status: "new", remindOn: { $in: [null, ""] } }, // null also matches requests that never had the field
      ],
    };
    const total = await col.countDocuments(filter);
    const rows = await col.find(filter).sort({ createdAt: 1, _id: 1 }).limit(limit).toArray();
    return { items: rows.map(({ _id, ...lead }) => ({ ...(lead as Lead), id: String(_id) })), total };
  }
  async getLead(id: string) {
    if (!ObjectId.isValid(id)) return null;
    const row = await (await this.leads()).findOne({ _id: new ObjectId(id) });
    if (!row) return null;
    const { _id, ...lead } = row;
    return { ...(lead as Lead), id: String(_id) };
  }
  async countLeadsByStatus() {
    const rows = await (await this.leads()).aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]).toArray();
    const counts = noLeads();
    for (const row of rows) if (row._id in counts) counts[row._id as Lead["status"]] = row.n as number;
    return counts;
  }
  async countLeadsByChannel(since: Date) {
    const rows = await (await this.leads()).aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: "$channel", n: { $sum: 1 } } }]).toArray();
    return tidyChannels(rows.map((r) => ({ channel: r._id as string | null, count: r.n as number })));
  }
  private async changeLead(id: string, change: UpdateFilter<Lead>) {
    if (!ObjectId.isValid(id)) return false;
    return (await (await this.leads()).updateOne({ _id: new ObjectId(id) }, change)).matchedCount > 0;
  }
  updateLead(id: string, patch: LeadPatch) {
    return this.changeLead(id, { $set: patch });
  }
  addLeadNote(id: string, note: LeadNote) {
    return this.changeLead(id, { $push: { notes: { $each: [note], $position: 0, $slice: MAX_LEAD_NOTES } } });
  }
  removeLeadNote(id: string, at: Date) {
    return this.changeLead(id, { $pull: { notes: { at } } });
  }
  async countLeadsSince(since: Date) {
    return (await this.leads()).countDocuments({ createdAt: { $gte: since } });
  }
  async countRecentLeads(ipHash: string, since: Date) {
    return (await this.leads()).countDocuments({ ipHash, createdAt: { $gte: since } });
  }
  async hasRecentLead(phone: string, since: Date) {
    return !!(await (await this.leads()).findOne({ phone, createdAt: { $gte: since } }, { projection: { _id: 1 } }));
  }
  private async failures(): Promise<Collection<{ key: string; at: Date }>> {
    return (await this.database()).collection<{ key: string; at: Date }>("login_failures");
  }
  async recordLoginFailure(key: string, at: Date) {
    await (await this.failures()).insertOne({ key, at });
  }
  async countLoginFailures(key: string, since: Date) {
    return (await this.failures()).countDocuments({ key, at: { $gte: since } });
  }

  private async credentials(): Promise<Collection<{ _id: string; entry: string; seed: string; changedAt: Date }>> {
    return (await this.database()).collection("admin_credentials");
  }
  private async resetTokens(): Promise<Collection<{ _id: string; email: string; expiresAt: Date }>> {
    return (await this.database()).collection("reset_tokens");
  }
  async getCredential(email: string): Promise<Credential | null> {
    const row = await (await this.credentials()).findOne({ _id: email });
    return row ? { email, entry: row.entry, seed: row.seed, changedAt: row.changedAt } : null;
  }
  async setCredential({ email, entry, seed, changedAt }: Credential) {
    await (await this.credentials()).updateOne({ _id: email }, { $set: { entry, seed, changedAt } }, { upsert: true });
    await (await this.resetTokens()).deleteMany({ email });
  }
  async addResetToken(tokenHash: string, email: string, expiresAt: Date) {
    const col = await this.resetTokens();
    await col.deleteMany({ expiresAt: { $lte: new Date() } });
    await col.insertOne({ _id: tokenHash, email, expiresAt });
  }
  async takeResetToken(tokenHash: string, now: Date) {
    // Find and delete in one step, so two requests with the same link cannot both succeed.
    const row = await (await this.resetTokens()).findOneAndDelete({ _id: tokenHash });
    return row && row.expiresAt > now ? row.email : null;
  }

  async getContent(name: string): Promise<ContentDoc | null> {
    const row = await (await this.contentCol()).findOne({ _id: name });
    return row ? { name, data: row.data, updatedAt: row.updatedAt, updatedBy: row.updatedBy } : null;
  }

  async putContent(name: string, data: unknown, by: string, expected: Date | null): Promise<ContentDoc> {
    const col = await this.contentCol();
    const current = await col.findOne({ _id: name });
    if (current) {
      if (!expected || current.updatedAt.getTime() !== expected.getTime()) throw new ConflictError(name);
      await (await this.revisionCol()).insertOne({
        name, data: current.data, updatedAt: current.updatedAt, updatedBy: current.updatedBy, savedAt: new Date(),
      });
    } else if (expected) {
      throw new ConflictError(name);
    }
    const updatedAt = new Date(Math.max(Date.now(), (current?.updatedAt.getTime() ?? 0) + 1));
    // The filter pins the previous updatedAt, so two simultaneous saves cannot both win.
    const result = await col.updateOne(
      current ? { _id: name, updatedAt: current.updatedAt } : { _id: name },
      { $set: { data, updatedAt, updatedBy: by } },
      { upsert: !current },
    );
    if (current && result.matchedCount === 0) throw new ConflictError(name);
    return { name, data, updatedAt, updatedBy: by };
  }

  async listRevisions(name: string, limit: number, skip = 0): Promise<ContentDoc[]> {
    const rows = await (await this.revisionCol()).find({ name }).sort({ savedAt: -1, updatedAt: -1 }).skip(skip).limit(limit).toArray();
    return rows.map((r) => ({ name, data: r.data, updatedAt: r.updatedAt, updatedBy: r.updatedBy }));
  }
  async countRevisions(name: string) {
    return (await this.revisionCol()).countDocuments({ name });
  }
  async getRevision(name: string, updatedAt: Date): Promise<ContentDoc | null> {
    const row = await (await this.revisionCol()).findOne({ name, updatedAt });
    return row ? { name, data: row.data, updatedAt: row.updatedAt, updatedBy: row.updatedBy } : null;
  }

  async exportAll(revisionsPerName: number) {
    const rows = await (await this.contentCol()).find({ _id: { $not: /^_/ } } as never).toArray();
    const content = rows.map((r) => ({ name: r._id, data: r.data, updatedAt: r.updatedAt, updatedBy: r.updatedBy }));
    const revisions: ContentDoc[] = [];
    for (const doc of content) revisions.push(...(await this.listRevisions(doc.name, revisionsPerName)));
    return { content, revisions };
  }

  async spike() {
    const t0 = performance.now();
    const db = await this.database();
    const t1 = performance.now();
    await db.command({ ping: 1 });
    const t2 = performance.now();
    const col = db.collection("_spike");
    const { insertedId } = await col.insertOne({ at: new Date() });
    const t3 = performance.now();
    await col.findOne({ _id: insertedId });
    await col.deleteOne({ _id: insertedId });
    const t4 = performance.now();
    return { connectMs: t1 - t0, pingMs: t2 - t1, writeMs: t3 - t2, readDeleteMs: t4 - t3 };
  }

  async close() {
    await this.client.close().catch(() => {});
  }
}
