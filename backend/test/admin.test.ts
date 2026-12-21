import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../src/index";
import { resetAuthCache } from "../src/admin-auth";
import { getMemoryStore, resetMemoryStore } from "../src/store";

const ORIGIN = "https://site.test";
const DEV = { STORE: "memory", ALLOWED_ORIGINS: ORIGIN, IP_SALT: "s", ADMIN_DEV_EMAIL: "ed@aka.test" };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;
type Res = Omit<Response, "json"> & { json(): Promise<Json> };
const call = (path: string, init: RequestInit & { env?: Record<string, string> } = {}): Promise<Res> => {
  const { env = DEV, headers, ...rest } = init;
  return app.request(`/api/admin${path}`, { ...rest, headers: { origin: ORIGIN, "content-type": "application/json", ...headers } }, env) as Promise<Res>;
};
const put = (name: string, body: unknown) => call(`/content/${name}`, { method: "PUT", body: JSON.stringify(body) });

beforeEach(() => resetMemoryStore());

describe("admin auth", () => {
  it("rejects requests with no identity", async () => {
    const res = await call("/me", { env: { ...DEV, ADMIN_DEV_EMAIL: "" } });
    expect(res.status).toBe(401);
  });
  it("never trusts the dev email against a real database", async () => {
    const res = await call("/me", { env: { ...DEV, STORE: "mongo" } });
    expect(res.status).toBe(401);
  });
  it("accepts the dev editor in memory mode", async () => {
    const res = await call("/me");
    expect(await res.json()).toEqual({ ok: true, email: "ed@aka.test" });
  });
  it("blocks state changes from another origin", async () => {
    const res = await call("/content/stats", { method: "PUT", headers: { origin: "https://evil.test" }, body: "{}" });
    expect(res.status).toBe(403);
  });
});

describe("admin auth with a Cloudflare Access JWT", () => {
  const TEAM = "team.cloudflareaccess.com";
  const AUD = "aud-123";
  const env = { STORE: "memory", ALLOWED_ORIGINS: ORIGIN, ACCESS_TEAM_DOMAIN: TEAM, ACCESS_AUD: AUD, ADMIN_EMAILS: "Ed@aka.test" };
  let privateKey: CryptoKey;
  let jwk: JsonWebKey;
  const enc = (o: unknown) => btoa(JSON.stringify(o)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");

  beforeAll(async () => {
    const pair = (await crypto.subtle.generateKey(
      { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
      true,
      ["sign", "verify"],
    )) as CryptoKeyPair;
    privateKey = pair.privateKey;
    jwk = { ...((await crypto.subtle.exportKey("jwk", pair.publicKey)) as JsonWebKey), kid: "k1" } as JsonWebKey;
  });
  beforeEach(() => {
    resetAuthCache();
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ keys: [jwk] })));
  });

  async function token(claims: Record<string, unknown> = {}, kid = "k1") {
    const head = enc({ alg: "RS256", kid });
    const body = enc({ aud: [AUD], iss: `https://${TEAM}`, email: "ed@aka.test", exp: Math.floor(Date.now() / 1000) + 600, ...claims });
    const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", privateKey, new TextEncoder().encode(`${head}.${body}`)));
    return `${head}.${body}.${btoa(String.fromCharCode(...sig)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_")}`;
  }
  const me = async (jwt: string | null) =>
    (await call("/me", { env, headers: jwt ? { "cf-access-jwt-assertion": jwt } : {} })).status;

  it("accepts a valid token for an allowed email (case-insensitive)", async () => expect(await me(await token())).toBe(200));
  it("rejects no token", async () => expect(await me(null)).toBe(401));
  it("rejects a wrong audience", async () => expect(await me(await token({ aud: ["other"] }))).toBe(401));
  it("rejects an expired token", async () => expect(await me(await token({ exp: 1 }))).toBe(401));
  it("rejects an email that is not on the allowlist", async () => expect(await me(await token({ email: "x@aka.test" }))).toBe(401));
  it("rejects a wrong issuer", async () => expect(await me(await token({ iss: "https://evil" }))).toBe(401));
  it("rejects a tampered payload", async () => {
    const [h, , s] = (await token()).split(".");
    expect(await me(`${h}.${enc({ aud: [AUD], iss: `https://${TEAM}`, email: "ed@aka.test", exp: 9e9 })}.${s}`)).toBe(401);
  });
  it("rejects an unknown key id", async () => expect(await me(await token({}, "nope"))).toBe(401));
});

describe("admin content", () => {
  const stats = { items: [{ target: 5, label: "Homes", icon: "building" }] };

  it("serves seed content before the first save", async () => {
    const body = (await (await call("/content/services")).json()) as Json as Json;
    expect(body.source).toBe("seed");
    expect(body.schema.properties.items.type).toBe("array");
    expect(body.data.items.length).toBeGreaterThan(0);
  });
  it("404s an unknown name (including internal ones)", async () => {
    expect((await call("/content/_publish")).status).toBe(404);
    expect((await call("/content/nope")).status).toBe(404);
  });
  it("rejects invalid content with field paths", async () => {
    const res = await put("stats", { data: { items: [{ target: -1, label: "", icon: "x" }] }, expectedUpdatedAt: null });
    expect(res.status).toBe(400);
    expect((await res.json()).errors.length).toBeGreaterThan(0);
  });
  it("saves, then needs the latest updatedAt to save again", async () => {
    const first = await (await put("stats", { data: stats, expectedUpdatedAt: null })).json();
    expect(first.ok).toBe(true);
    expect((await put("stats", { data: stats, expectedUpdatedAt: null })).status).toBe(409);
    const next = { items: [{ target: 9, label: "Homes", icon: "building" }] };
    expect((await put("stats", { data: next, expectedUpdatedAt: first.updatedAt })).status).toBe(200);
    expect((await (await call("/content/stats")).json()).data).toEqual(next);
  });
  it("lists revisions and restores one as a new save", async () => {
    const a = await (await put("stats", { data: stats, expectedUpdatedAt: null })).json();
    const next = { items: [{ target: 9, label: "Homes", icon: "building" }] };
    const b = await (await put("stats", { data: next, expectedUpdatedAt: a.updatedAt })).json();
    const revs = (await (await call("/content/stats/revisions")).json()).items;
    expect(revs).toHaveLength(1);
    const res = await call("/content/stats/restore", {
      method: "POST",
      body: JSON.stringify({ revisionUpdatedAt: revs[0].updatedAt, expectedUpdatedAt: b.updatedAt }),
    });
    expect(res.status).toBe(200);
    expect((await (await call("/content/stats")).json()).data).toEqual(stats);
  });
  it("pages revisions", async () => {
    let updatedAt: string | null = null;
    for (let i = 0; i < 4; i++) {
      const body: { updatedAt: string } = await (await put("stats", { data: { items: [{ target: i + 1, label: "Homes", icon: "building" }] }, expectedUpdatedAt: updatedAt })).json();
      updatedAt = body.updatedAt;
    }
    const page1 = await (await call("/content/stats/revisions?page=1&pageSize=2")).json();
    expect(page1).toMatchObject({ total: 3, page: 1, pageSize: 2 });
    expect(page1.items).toHaveLength(2);
    expect((await (await call("/content/stats/revisions?page=2&pageSize=2")).json()).items).toHaveLength(1);
  });
  it("lists names with their source", async () => {
    const items = (await (await call("/content")).json()).items;
    expect(items.map((i: { name: string }) => i.name).sort()).toEqual(["process", "projects", "services", "settings", "stats", "testimonials"]);
  });
});

describe("admin leads", () => {
  const lead = { name: "A", phone: "0779770444", service: "x", interest: "", source: "/", ipHash: "secret-hash", status: "new" as const, createdAt: new Date() };

  it("lists leads without the ip hash and updates status", async () => {
    await getMemoryStore().addLead(lead);
    const [item] = (await (await call("/leads")).json()).items;
    expect(item.ipHash).toBeUndefined();
    expect((await call(`/leads/${item.id}`, { method: "PATCH", body: JSON.stringify({ status: "contacted" }) })).status).toBe(200);
    expect(getMemoryStore().leads[0].status).toBe("contacted");
  });
  it("rejects a bad status and unknown ids", async () => {
    await getMemoryStore().addLead(lead);
    expect((await call("/leads/1", { method: "PATCH", body: JSON.stringify({ status: "won" }) })).status).toBe(400);
    expect((await call("/leads/99", { method: "PATCH", body: JSON.stringify({ status: "closed" }) })).status).toBe(404);
  });
  it("summarises where recent requests came from", async () => {
    const store = getMemoryStore();
    await store.addLead({ ...lead, channel: "google", createdAt: new Date() });
    await store.addLead({ ...lead, channel: "google", createdAt: new Date() });
    await store.addLead({ ...lead, channel: "direct", createdAt: new Date() });
    await store.addLead({ ...lead, createdAt: new Date() });
    await store.addLead({ ...lead, channel: "facebook", createdAt: new Date(Date.now() - 40 * 86_400_000) });
    const body = await (await call("/leads/sources")).json();
    expect(body.days).toBe(30);
    expect(body.items).toEqual([{ channel: "google", count: 2 }, { channel: "direct", count: 1 }, { channel: "unknown", count: 1 }]);
    expect((await (await call("/leads/sources?days=90")).json()).items.map((r: { channel: string }) => r.channel)).toContain("facebook");
    expect((await (await call("/leads/sources?days=zzz")).json()).days).toBe(30);
  });

  it("pages leads server-side: new first, filtered by status, with counts", async () => {
    const store = getMemoryStore();
    for (let i = 0; i < 5; i++) await store.addLead({ ...lead, name: `L${i}`, status: i % 2 ? "contacted" : "new", createdAt: new Date(1000 * (i + 1)) });
    const first = await (await call("/leads?page=1&pageSize=2")).json();
    expect(first.items.map((l: { name: string }) => l.name)).toEqual(["L4", "L2"]);
    expect(first).toMatchObject({ total: 5, page: 1, pageSize: 2, counts: { all: 5, new: 3, contacted: 2, closed: 0 } });
    const last = await (await call("/leads?page=3&pageSize=2")).json();
    expect(last.items.map((l: { name: string }) => l.name)).toEqual(["L1"]);
    const contacted = await (await call("/leads?status=contacted")).json();
    expect(contacted.total).toBe(2);
    expect(contacted.items.every((l: { status: string }) => l.status === "contacted")).toBe(true);
    expect(contacted.items[0].ipHash).toBeUndefined();
    expect((await call("/leads?status=won")).status).toBe(400);
  });
  it("saves a trimmed note, with or without a status change", async () => {
    await getMemoryStore().addLead(lead);
    expect((await call("/leads/1", { method: "PATCH", body: JSON.stringify({ note: "  called Tuesday  " }) })).status).toBe(200);
    expect(getMemoryStore().leads[0].note).toBe("called Tuesday");
    expect(getMemoryStore().leads[0].status).toBe("new");
    expect((await call("/leads/1", { method: "PATCH", body: JSON.stringify({ status: "closed", note: "won" }) })).status).toBe(200);
    expect(getMemoryStore().leads[0]).toMatchObject({ status: "closed", note: "won" });
  });
  it("rejects an empty patch, a non-text note and an overlong note", async () => {
    await getMemoryStore().addLead(lead);
    for (const body of [{}, { note: 5 }, { note: "x".repeat(501) }]) {
      expect((await call("/leads/1", { method: "PATCH", body: JSON.stringify(body) })).status).toBe(400);
    }
    expect((await call("/leads/99", { method: "PATCH", body: JSON.stringify({ note: "hi" }) })).status).toBe(404);
  });
});

describe("publish", () => {
  const env = { ...DEV, DEPLOY_HOOK_URL: "https://hook.test/x" };
  beforeEach(() => vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 200 }))));

  it("is 501 until a deploy hook is configured", async () => {
    expect((await call("/publish", { method: "POST" })).status).toBe(501);
  });
  const gh = { ...DEV, GITHUB_REPO: "own/repo", GITHUB_DISPATCH_TOKEN: "tok" };
  it("starts the GitHub workflow with the right request", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 204 })));
    expect((await call("/publish", { method: "POST", env: gh })).status).toBe(200);
    const [url, init] = (fetch as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0];
    expect(url).toBe("https://api.github.com/repos/own/repo/actions/workflows/deploy-site.yml/dispatches");
    expect(JSON.parse(init.body as string)).toEqual({ ref: "main" });
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok");
  });
  it("reports a failed start and does not lock the editor out", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 403 })));
    const failed = await call("/publish", { method: "POST", env: gh });
    expect(failed.status).toBe(502);
    expect((await failed.json()).error).toBe("build_not_started");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 204 })));
    expect((await call("/publish", { method: "POST", env: gh })).status).toBe(200);
  });
  it("triggers the hook once, then enforces the cooldown", async () => {
    expect((await call("/publish", { method: "POST", env })).status).toBe(200);
    const second = await call("/publish", { method: "POST", env });
    expect(second.status).toBe(429);
    expect((await second.json()).retryAfterSeconds).toBeGreaterThan(0);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
