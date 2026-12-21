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

  it("stores and lists leads newest first", async () => {
    await store.addLead(lead({ name: "old", createdAt: new Date(Date.now() - 5000) }));
    await store.addLead(lead({ name: "new" }));
    const list = await store.listLeads(10);
    expect(list.map((l) => l.name).slice(0, 2)).toEqual(["new", "old"]);
  });

  it("saves a note on a lead and reports unknown ids", async () => {
    await store.addLead(lead({ name: "noted" }));
    const [saved] = await store.listLeads(10);
    expect(await store.updateLeadNote(saved.id!, "call back Friday")).toBe(true);
    expect((await store.listLeads(10))[0].note).toBe("call back Friday");
    expect(await store.updateLeadNote("000000000000000000000000", "x")).toBe(false);
    expect(await store.updateLeadNote("not-an-id", "x")).toBe(false);
  });

  it("counts recent leads per IP hash and detects duplicate phones", async () => {
    await store.addLead(lead({ ipHash: "ipX", phone: "0711111111" }));
    expect(await store.countRecentLeads("ipX", new Date(Date.now() - 60_000))).toBe(1);
    expect(await store.countRecentLeads("ipX", new Date(Date.now() + 1000))).toBe(0);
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

  it("returns spike timings", async () => {
    const t = await store.spike();
    expect(Object.keys(t)).toContain("pingMs");
  });
});
