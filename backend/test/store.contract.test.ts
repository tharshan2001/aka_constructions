import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MemoryStore } from "../src/store/memory";
import { MongoStore } from "../src/store/mongo";
import { ConflictError, type Store } from "../src/store/types";

// Same behaviour tests run against both implementations. The Mongo run needs a real server:
//   MONGODB_TEST_URI=mongodb://127.0.0.1:27099 npm test
const makers: [string, () => Store][] = [["memory", () => new MemoryStore()]];
if (process.env.MONGODB_TEST_URI) {
  makers.push(["mongo", () => new MongoStore(process.env.MONGODB_TEST_URI!, `aka_test_${Date.now()}`)]);
}

describe.each(makers)("Store contract: %s", (_name, make) => {
  let store: Store;
  beforeAll(async () => {
    store = make();
    await store.ensureIndexes();
  });
  afterAll(async () => {
    await store.close();
  });

  const lead = (over: Record<string, unknown> = {}) => ({
    name: "A", phone: "0779770444", service: "Not sure yet", interest: "", source: "/", ipHash: "h1",
    status: "new" as const, createdAt: new Date(), ...over,
  });

  it("pings", async () => {
    await store.ping();
  });

  it("counts recent failed sign-ins per key", async () => {
    const now = Date.now();
    await store.recordLoginFailure("k-a", new Date(now - 2 * 60 * 60 * 1000));
    await store.recordLoginFailure("k-a", new Date(now - 1000));
    await store.recordLoginFailure("k-a", new Date(now));
    await store.recordLoginFailure("k-b", new Date(now));
    expect(await store.countLoginFailures("k-a", new Date(now - 15 * 60 * 1000))).toBe(2);
    expect(await store.countLoginFailures("k-b", new Date(now - 15 * 60 * 1000))).toBe(1);
    expect(await store.countLoginFailures("nobody", new Date(now - 15 * 60 * 1000))).toBe(0);
  });

  it("keeps an editor's password hash, and lets a reset link be used once and only in time", async () => {
    expect(await store.getCredential("ed@aka.test")).toBeNull();
    const later = new Date(Date.now() + 60_000);
    await store.addResetToken("t-used", "ed@aka.test", later);
    await store.addResetToken("t-late", "ed@aka.test", new Date(Date.now() + 5));
    expect(await store.takeResetToken("t-used", new Date())).toBe("ed@aka.test");
    expect(await store.takeResetToken("t-used", new Date())).toBeNull();
    expect(await store.takeResetToken("t-late", later)).toBeNull();
    expect(await store.takeResetToken("t-unknown", new Date())).toBeNull();

    await store.addResetToken("t-ed", "ed@aka.test", later);
    await store.addResetToken("t-amy", "amy@aka.test", later);
    const row = { email: "ed@aka.test", entry: "ed@aka.test=a.b", seed: "s", changedAt: new Date() };
    await store.setCredential(row);
    await store.setCredential({ ...row, entry: "ed@aka.test=c.d" });
    expect((await store.getCredential("ed@aka.test"))?.entry).toBe("ed@aka.test=c.d");
    expect(await store.takeResetToken("t-ed", new Date())).toBeNull(); // cancelled by the change
    expect(await store.takeResetToken("t-amy", new Date())).toBe("amy@aka.test");
  });

  it("stores and lists leads newest first", async () => {
    await store.addLead(lead({ name: "old", createdAt: new Date(Date.now() - 5000) }));
    await store.addLead(lead({ name: "new" }));
    const list = await store.listLeads(10);
    expect(list.map((l) => l.name).slice(0, 2)).toEqual(["new", "old"]);
  });

  it("pages leads (new first) and counts them by status", async () => {
    await store.addLead(lead({ name: "page-a", status: "contacted", createdAt: new Date(Date.now() - 3000) }));
    await store.addLead(lead({ name: "page-b", status: "new", createdAt: new Date(Date.now() - 2000) }));
    await store.addLead(lead({ name: "page-c", status: "new", createdAt: new Date(Date.now() - 1000) }));
    const all = await store.listLeadsPage({ skip: 0, limit: 100 });
    const mine = all.items.filter((l) => l.name.startsWith("page-")).map((l) => l.name);
    expect(mine).toEqual(["page-c", "page-b", "page-a"]);
    const news = await store.listLeadsPage({ status: "new", skip: 0, limit: 1 });
    expect(news.items).toHaveLength(1);
    expect(news.total).toBeGreaterThanOrEqual(2);
    const counts = await store.countLeadsByStatus();
    expect(counts.new).toBeGreaterThanOrEqual(2);
    expect(counts.contacted).toBeGreaterThanOrEqual(1);
  });

  it("counts recent requests by channel, merging blanks into unknown", async () => {
    const since = new Date(Date.now() - 1000 * 60 * 60);
    await store.addLead(lead({ name: "ch-1", channel: "ch-test-google", createdAt: new Date() }));
    await store.addLead(lead({ name: "ch-2", channel: "ch-test-google", createdAt: new Date() }));
    await store.addLead(lead({ name: "ch-3", channel: "ch-test-facebook", createdAt: new Date() }));
    await store.addLead(lead({ name: "ch-old", channel: "ch-test-old", createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24) }));
    const rows = await store.countLeadsByChannel(since);
    expect(rows.find((r) => r.channel === "ch-test-google")?.count).toBe(2);
    expect(rows.find((r) => r.channel === "ch-test-facebook")?.count).toBe(1);
    expect(rows.find((r) => r.channel === "ch-test-old")).toBeUndefined();
    expect(rows.filter((r) => r.channel === "unknown").length).toBeLessThanOrEqual(1);
    const counts = rows.map((r) => r.count);
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
  });

  it("saves a note on a lead and reports unknown ids", async () => {
    await store.addLead(lead({ name: "noted" }));
    const [saved] = await store.listLeads(10);
    expect(await store.updateLead(saved.id!, { note: "call back Friday" })).toBe(true);
    expect((await store.listLeads(10))[0].note).toBe("call back Friday");
    expect(await store.updateLead("000000000000000000000000", { note: "x" })).toBe(false);
    expect(await store.updateLead("not-an-id", { note: "x" })).toBe(false);
  });

  it("keeps dated notes newest first, and removes one", async () => {
    await store.addLead(lead({ name: "talked", createdAt: new Date(Date.now() + 1000) }));
    const id = (await store.listLeads(1))[0].id!;
    const [first, second] = [new Date(1000), new Date(2000)];
    expect(await store.addLeadNote(id, { at: first, by: "ed@aka.test", text: "one" })).toBe(true);
    expect(await store.addLeadNote(id, { at: second, by: "ed@aka.test", text: "two" })).toBe(true);
    expect((await store.getLead(id))?.notes?.map((n) => n.text)).toEqual(["two", "one"]);
    expect(await store.removeLeadNote(id, second)).toBe(true);
    expect((await store.getLead(id))?.notes?.map((n) => n.text)).toEqual(["one"]);
    expect(await store.addLeadNote("not-an-id", { at: first, by: "x", text: "x" })).toBe(false);
    expect(await store.getLead("not-an-id")).toBeNull();
    expect(await store.getLead("000000000000000000000000")).toBeNull();
  });

  it("lists who to call on a day, longest wait first", async () => {
    const at = (minutes: number) => new Date(Date.UTC(2020, 0, 1, 0, minutes));
    await store.addLead(lead({ name: "call-later", createdAt: at(1), remindOn: "2030-01-02" }));
    await store.addLead(lead({ name: "call-due", createdAt: at(3), status: "quoted", remindOn: "2030-01-01" }));
    await store.addLead(lead({ name: "call-new", createdAt: at(2) }));
    await store.addLead(lead({ name: "call-cleared", createdAt: at(4), remindOn: null }));
    await store.addLead(lead({ name: "call-won", createdAt: at(1), status: "won", remindOn: "2030-01-01" }));
    await store.addLead(lead({ name: "call-talked", createdAt: at(1), status: "contacted" }));
    const names = async (day: string) => (await store.listLeadsToCall(day, 100)).items.map((l) => l.name).filter((n) => n.startsWith("call-"));
    expect(await names("2030-01-01")).toEqual(["call-new", "call-due", "call-cleared"]);
    expect(await names("2030-01-02")).toEqual(["call-later", "call-new", "call-due", "call-cleared"]);
    const one = await store.listLeadsToCall("2030-01-01", 1);
    expect(one.items).toHaveLength(1);
    expect(one.total).toBeGreaterThanOrEqual(3);
  });

  it("searches names, jobs and phone numbers however they are written", async () => {
    await store.addLead(lead({ name: "Find (me)", phone: "0719998877", service: "Zed roofing", interest: "Blue tiles", status: "won" }));
    const found = async (search: string, status?: "won" | "new") => (await store.listLeadsPage({ search, status, skip: 0, limit: 50 })).items.map((l) => l.name);
    for (const typed of ["find (ME)", "zed roof", "blue", "0719998877", "+94 71 999", "071-999-8877"]) expect(await found(typed)).toEqual(["Find (me)"]);
    expect(await found("zed", "won")).toEqual(["Find (me)"]);
    expect(await found("zed", "new")).toEqual([]);
    expect(await found("[")).toEqual([]);
  });

  it("counts recent leads per IP hash and detects duplicate phones", async () => {
    await store.addLead(lead({ ipHash: "ipX", phone: "0711111111" }));
    expect(await store.countRecentLeads("ipX", new Date(Date.now() - 60_000))).toBe(1);
    expect(await store.countRecentLeads("ipX", new Date(Date.now() + 1000))).toBe(0);
    expect(await store.countLeadsSince(new Date(Date.now() - 60_000))).toBeGreaterThanOrEqual(1);
    expect(await store.countLeadsSince(new Date(Date.now() + 1000))).toBe(0);
    expect(await store.hasRecentLead("0711111111", new Date(Date.now() - 60_000))).toBe(true);
    expect(await store.hasRecentLead("0700000000", new Date(Date.now() - 60_000))).toBe(false);
  });

  it("versions content with an optimistic lock and keeps revisions", async () => {
    expect(await store.getContent("services")).toBeNull();
    const v1 = await store.putContent("services", { items: [1] }, "ann", null);
    const v2 = await store.putContent("services", { items: [1, 2] }, "bob", v1.updatedAt);
    expect(v2.updatedAt.getTime()).toBeGreaterThan(v1.updatedAt.getTime());
    // stale writer (still holding v1) must lose
    await expect(store.putContent("services", { items: [9] }, "eve", v1.updatedAt)).rejects.toBeInstanceOf(ConflictError);
    // creating something that already exists, or updating without a token, must also lose
    await expect(store.putContent("services", {}, "eve", null)).rejects.toBeInstanceOf(ConflictError);
    expect((await store.getContent("services"))?.data).toEqual({ items: [1, 2] });
    const revs = await store.listRevisions("services", 10);
    expect(revs).toHaveLength(1);
    expect(revs[0].data).toEqual({ items: [1] });
    expect(revs[0].updatedBy).toBe("ann");
    // paging and lookup by version
    await store.putContent("services", { items: [1, 2, 3] }, "cy", v2.updatedAt);
    expect(await store.countRevisions("services")).toBe(2);
    expect(await store.listRevisions("services", 1, 0)).toHaveLength(1);
    expect(await store.listRevisions("services", 1, 1)).toHaveLength(1);
    expect(await store.listRevisions("services", 1, 2)).toHaveLength(0);
    expect((await store.getRevision("services", v1.updatedAt))?.data).toEqual({ items: [1] });
    expect(await store.getRevision("services", new Date(0))).toBeNull();
  });

  it("exports content and recent revisions, without internal records", async () => {
    const a = await store.putContent("export-me", { v: 1 }, "ed", null);
    const b = await store.putContent("export-me", { v: 2 }, "ed", a.updatedAt);
    await store.putContent("export-me", { v: 3 }, "ed", b.updatedAt);
    await store.putContent("_internal", { x: 1 }, "ed", null);
    const { content, revisions } = await store.exportAll(1);
    expect(content.find((d) => d.name === "export-me")?.data).toEqual({ v: 3 });
    expect(content.some((d) => d.name.startsWith("_"))).toBe(false);
    const mine = revisions.filter((r) => r.name === "export-me");
    expect(mine).toHaveLength(1);
    expect(mine[0].data).toEqual({ v: 2 });
  });

  it("stores pictures once, returns the same bytes, and lists newest first without the bytes", async () => {
    const bytes = new Uint8Array([0xff, 0xd8, 0xff, 1, 2, 3, 250, 0, 7]);
    const file = (name: string, at: number) => ({ name, type: "jpg" as const, size: bytes.length, data: bytes, createdAt: new Date(at), createdBy: "ed@aka.test" });
    expect(await store.putMedia(file("one-11111111.jpg", 1000))).toBe(true);
    expect(await store.putMedia(file("one-11111111.jpg", 2000))).toBe(false);
    expect(await store.putMedia(file("two-22222222.jpg", 3000))).toBe(true);
    const got = await store.getMedia("one-11111111.jpg");
    expect([...got!.data]).toEqual([...bytes]);
    expect(got!.createdAt.getTime()).toBe(1000);
    expect(await store.getMedia("missing-00000000.jpg")).toBeNull();
    const page = await store.listMedia(0, 10);
    expect(page.total).toBe(2);
    expect(page.items.map((i) => i.name)).toEqual(["two-22222222.jpg", "one-11111111.jpg"]);
    expect(page.items[0]).not.toHaveProperty("data");
    expect((await store.listMedia(1, 1)).items.map((i) => i.name)).toEqual(["one-11111111.jpg"]);
  });
  it("returns spike timings", async () => {
    const t = await store.spike();
    expect(Object.keys(t)).toContain("pingMs");
  });
});
