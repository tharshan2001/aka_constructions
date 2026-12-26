import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/index";
import { resetPublicContentCache } from "../src/public-content";
import { getMemoryStore, resetMemoryStore } from "../src/store";

const ORIGIN = "https://site.test";
const ENV = { STORE: "memory", ALLOWED_ORIGINS: ORIGIN, IP_SALT: "s" };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;
const get = (origin: string | null = ORIGIN) => app.request("/api/content", { headers: origin ? { origin } : {} }, ENV);

beforeEach(() => {
  resetMemoryStore();
  resetPublicContentCache();
});

describe("public content", () => {
  it("returns nothing when no editor has saved anything, so the site keeps what it was built with", async () => {
    const body = (await (await get()).json()) as Json;
    expect(body).toEqual({ ok: true, updatedAt: null, content: {} });
  });
  it("returns saved sections only, with no sign-in", async () => {
    await getMemoryStore().putContent("stats", { items: [{ target: 7, label: "Homes", icon: "building" }] }, "ed@aka.test", null);
    const res = await get();
    const body = (await res.json()) as Json;
    expect(res.status).toBe(200);
    expect(Object.keys(body.content)).toEqual(["stats"]);
    expect(body.content.stats.items[0].target).toBe(7);
    expect(body.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
  it("never shows a hidden project, and one must stay visible", async () => {
    const { default: projects } = await import("../../content/projects.json");
    const { contentSchemas } = await import("../../shared/content-schemas.mjs");
    const items = projects.items.map((p, i) => ({ ...p, hidden: i === 0 }));
    await getMemoryStore().putContent("projects", { items }, "ed@aka.test", null);
    const body = (await (await get()).json()) as Json;
    expect(body.content.projects.items.map((p: { id: number }) => p.id)).toEqual(items.slice(1).map((p) => p.id));
    expect(contentSchemas.projects.safeParse({ items: items.map((p) => ({ ...p, hidden: true })) }).success).toBe(false);
  });
  it("leaves out a saved section that no longer passes the content rules", async () => {
    await getMemoryStore().putContent("stats", { items: [{ target: -5, label: "", icon: "nope" }] }, "ed@aka.test", null);
    await getMemoryStore().putContent("services", { items: [{ title: "Roofing", description: "Roofs", icon: "home" }] }, "ed@aka.test", null);
    expect(Object.keys(((await (await get()).json()) as Json).content)).toEqual(["services"]);
  });
  it("fills in fields that were added after the content was saved", async () => {
    const { default: settings } = await import("../../content/settings.json");
    const { googleReviews: _removed, ...old } = settings as Record<string, unknown>;
    await getMemoryStore().putContent("settings", old, "ed@aka.test", null);
    const body = (await (await get()).json()) as Json;
    expect(body.content.settings.googleReviews).toEqual({ profileUrl: "", rating: 0, count: 0, items: [] });
  });
  it("never includes internal records such as the publish marker", async () => {
    await getMemoryStore().putContent("_publish", { at: new Date().toISOString(), by: "ed@aka.test" }, "ed@aka.test", null);
    expect(((await (await get()).json()) as Json).content).toEqual({});
  });
  it("does not expose editor emails or leads", async () => {
    await getMemoryStore().putContent("stats", { items: [{ target: 3, label: "Homes", icon: "building" }] }, "secret-editor@aka.test", null);
    expect(JSON.stringify(await (await get()).json())).not.toContain("secret-editor");
  });
  it("is cached for a few seconds and tells browsers to cache briefly", async () => {
    const first = await get();
    expect(first.headers.get("cache-control")).toContain("max-age=10");
    await getMemoryStore().putContent("stats", { items: [{ target: 3, label: "Homes", icon: "building" }] }, "ed@aka.test", null);
    expect(((await (await get()).json()) as Json).content).toEqual({}); // still the cached answer
    resetPublicContentCache();
    expect(Object.keys(((await (await get()).json()) as Json).content)).toEqual(["stats"]);
  });
  it("shows a dashboard save at once and purges Cloudflare's copy", async () => {
    await get(); // fills the cache with the empty answer
    const purged: unknown[] = [];
    const ctx = { waitUntil() {}, passThroughOnException() {}, props: {}, cache: { purge: async (o: unknown) => void purged.push(o) } };
    const res = await app.request(
      "/api/admin/content/stats",
      { method: "PUT", headers: { origin: ORIGIN, "content-type": "application/json" }, body: JSON.stringify({ data: { items: [{ target: 9, label: "Homes", icon: "building" }] }, expectedUpdatedAt: null }) },
      { ...ENV, ADMIN_DEV_EMAIL: "ed@aka.test" },
      ctx as never,
    );
    expect(res.status).toBe(200);
    expect(purged).toEqual([{ tags: ["content"] }]);
    expect(((await (await get()).json()) as Json).content.stats.items[0].target).toBe(9);
  });
  it("never lets a private, failed or unknown answer be stored by a cache", async () => {
    const editor = { ...ENV, ADMIN_DEV_EMAIL: "ed@aka.test" };
    for (const [path, env] of [["/api/admin/leads", editor], ["/api/admin/content", editor], ["/api/admin/me", editor], ["/api/admin/export/leads", editor], ["/api/admin/leads", { ...ENV, ADMIN_DEV_EMAIL: "" }], ["/api/health", ENV], ["/api/nope", ENV], ["/api/media/nothing-00000000.png", ENV]] as const) {
      expect((await app.request(path, { headers: { origin: ORIGIN } }, env)).headers.get("cache-control"), path).toBe("no-store");
    }
  });
  it("lets the website's own address read it from the browser, and no one else", async () => {
    expect((await get(ORIGIN)).headers.get("access-control-allow-origin")).toBe(ORIGIN);
    expect((await get("https://evil.test")).headers.get("access-control-allow-origin")).toBeNull();
  });
});
