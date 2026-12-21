import { beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../src/index";
import { buildSnapshot, runBackup, serializeSnapshot } from "../src/backup";
import { getMemoryStore, resetMemoryStore } from "../src/store";

const ORIGIN = "https://site.test";
const ENV = {
  STORE: "memory", ALLOWED_ORIGINS: ORIGIN, ADMIN_DEV_EMAIL: "ed@aka.test",
  GITHUB_REPO: "own/repo", GITHUB_MEDIA_TOKEN: "tok",
};
const stats = { items: [{ target: 5, label: "Homes", icon: "building" }] };
const stats2 = { items: [{ target: 9, label: "Homes", icon: "building" }] };

type Call = [string, RequestInit | undefined];
const calls = () => (fetch as unknown as { mock: { calls: Call[] } }).mock.calls;
const b64 = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text)));

async function seed() {
  const store = getMemoryStore();
  const a = await store.putContent("stats", stats, "ed@aka.test", null);
  await store.putContent("stats", stats2, "ed@aka.test", a.updatedAt);
  await store.putContent("_publish", { at: "x" }, "ed", null);
  return store;
}

beforeEach(() => resetMemoryStore());

describe("snapshot", () => {
  it("holds content and revisions, and leaves out internal records and leads", async () => {
    const store = await seed();
    await store.addLead({ name: "Private Person", phone: "0771234567", service: "x", interest: "", source: "/", ipHash: "h", status: "new", createdAt: new Date() });
    const text = serializeSnapshot(await buildSnapshot(store));
    const snap = JSON.parse(text);
    expect(Object.keys(snap.content)).toEqual(["stats"]);
    expect(snap.content.stats.data).toEqual(stats2);
    expect(snap.revisions.stats).toHaveLength(1);
    expect(text).not.toContain("Private Person");
    expect(text).not.toContain("0771234567");
    expect(text).not.toContain("_publish");
  });
  it("is byte-identical when nothing changed", async () => {
    const store = await seed();
    expect(serializeSnapshot(await buildSnapshot(store))).toBe(serializeSnapshot(await buildSnapshot(store)));
  });
});

describe("runBackup", () => {
  it("commits the first snapshot", async () => {
    const store = await seed();
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init?: RequestInit) => (init?.method === "PUT" ? new Response("{}", { status: 201 }) : new Response("{}", { status: 404 }))));
    const status = await runBackup(ENV, store, "nightly job");
    expect(status.result).toBe("ok");
    const [url, init] = calls().find(([, i]) => i?.method === "PUT")!;
    expect(url).toContain("/contents/backups/content.json");
    const sent = JSON.parse(init!.body as string);
    expect(sent.sha).toBeUndefined();
    expect(JSON.parse(atob(sent.content)).content.stats.data).toEqual(stats2);
  });
  it("does not commit when the last backup is identical", async () => {
    const store = await seed();
    const text = serializeSnapshot(await buildSnapshot(store));
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ sha: "abc", content: b64(text) }), { status: 200 })));
    const status = await runBackup(ENV, store, "nightly job");
    expect(status.detail).toMatch(/No changes/);
    expect(calls().some(([, i]) => i?.method === "PUT")).toBe(false);
  });
  it("updates the existing file using its sha when content changed", async () => {
    const store = await seed();
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init?: RequestInit) =>
      init?.method === "PUT" ? new Response("{}", { status: 200 }) : new Response(JSON.stringify({ sha: "old-sha", content: b64("{}") }), { status: 200 })));
    await runBackup(ENV, store, "nightly job");
    const [, init] = calls().find(([, i]) => i?.method === "PUT")!;
    expect(JSON.parse(init!.body as string).sha).toBe("old-sha");
  });
  it("records a failure instead of throwing, so the dashboard can show it", async () => {
    const store = await seed();
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init?: RequestInit) => (init?.method === "PUT" ? new Response("no", { status: 403 }) : new Response("{}", { status: 404 }))));
    const status = await runBackup(ENV, store, "nightly job");
    expect(status.result).toBe("failed");
    expect(status.detail).toMatch(/403/);
    expect((await store.getContent("_backup"))?.data).toMatchObject({ result: "failed" });
  });
  it("reports when storage is not configured", async () => {
    const store = await seed();
    expect((await runBackup({ ...ENV, GITHUB_MEDIA_TOKEN: "" }, store, "x")).result).toBe("not_configured");
  });
});

describe("admin backup and export routes", () => {
  const call = (path: string, init: RequestInit = {}) => app.request(`/api/admin${path}`, { ...init, headers: { origin: ORIGIN, ...init.headers } }, ENV);

  it("runs a backup on demand, shows the status, and rate limits repeats", async () => {
    await seed();
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init?: RequestInit) => (init?.method === "PUT" ? new Response("{}", { status: 201 }) : new Response("{}", { status: 404 }))));
    expect((await call("/backup", { method: "POST" })).status).toBe(200);
    const last = ((await (await call("/backup")).json()) as { last: { result: string; by: string } }).last;
    expect(last).toMatchObject({ result: "ok", by: "ed@aka.test" });
    expect((await call("/backup", { method: "POST" })).status).toBe(429);
  });
  it("needs an editor", async () => {
    const res = await app.request("/api/admin/backup", { headers: { origin: ORIGIN } }, { ...ENV, ADMIN_DEV_EMAIL: "" });
    expect(res.status).toBe(401);
  });

  it("exports leads as a spreadsheet-safe CSV", async () => {
    await getMemoryStore().addLead({ name: '=HYPERLINK("http://evil")', phone: "+94 77 123 4567", service: 'Say "hi", ok', interest: "", source: "/", ipHash: "secret", status: "new", createdAt: new Date("2026-12-01T10:00:00Z") });
    const res = await call("/export/leads");
    expect(res.headers.get("content-type")).toContain("text/csv");
    expect(res.headers.get("content-disposition")).toContain("quote-requests.csv");
    const text = await res.text();
    expect(text).toContain(`"'=HYPERLINK(""http://evil"")"`);
    expect(text).toContain('"+94 77 123 4567"');
    expect(text).toContain('"Say ""hi"", ok"');
    expect(text).not.toContain("secret");
    expect(text).toContain("2026-12-01T10:00:00.000Z");
  });

  it("includes the channel and campaign in the CSV", async () => {
    await getMemoryStore().addLead({ name: "Asha", phone: "0771234567", service: "x", interest: "", source: "/", channel: "facebook", campaign: "spring", ipHash: "h", status: "new", createdAt: new Date("2026-12-01T10:00:00Z") });
    const text = await (await call("/export/leads")).text();
    expect(text).toContain('"Found us via","Campaign"');
    expect(text).toContain('"facebook","spring"');
  });
});
