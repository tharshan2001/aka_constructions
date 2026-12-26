import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../src/index";
import { makeUserEntry } from "../src/admin-auth";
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

describe("admin sign-in", () => {
  const SECRET = "a-test-secret-that-is-at-least-32-characters-long";
  let users: string;
  let env: Record<string, string>;
  const login = (email: string, password: string, over: Record<string, string> = {}, headers: Record<string, string> = {}) =>
    call("/login", { method: "POST", env: { ...env, ...over }, headers, body: JSON.stringify({ email, password }) });
  const session = async (over: Record<string, string> = {}) => ((await (await login("ed@aka.test", "correct horse battery", over)).json()) as Json).token as string;
  const me = async (token: string | null, over: Record<string, string> = {}) =>
    (await call("/me", { env: { ...env, ...over }, headers: token ? { authorization: `Bearer ${token}` } : {} })).status;

  beforeAll(async () => {
    users = `${await makeUserEntry("Ed@aka.test", "correct horse battery")},${await makeUserEntry("amy@aka.test", "another long passphrase")}`;
    env = { STORE: "memory", ALLOWED_ORIGINS: ORIGIN, IP_SALT: "s", ADMIN_USERS: users, ADMIN_SESSION_SECRET: SECRET };
  });

  it("signs in with the right password (email is case-insensitive) and returns a working token", async () => {
    const res = await login("ED@aka.test", "correct horse battery");
    const body = (await res.json()) as Json;
    expect(res.status).toBe(200);
    expect(body.email).toBe("ed@aka.test");
    expect(body.expiresAt).toBeGreaterThan(Date.now() / 1000);
    expect(await me(body.token)).toBe(200);
  });
  it("never stores or returns the password", async () => {
    expect(users).not.toContain("correct horse battery");
    expect(JSON.stringify(await (await login("ed@aka.test", "correct horse battery")).json())).not.toContain("correct horse battery");
  });
  it("rejects a wrong password and an unknown email with the same answer", async () => {
    const wrong = await login("ed@aka.test", "nope");
    const unknown = await login("nobody@aka.test", "correct horse battery");
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(await wrong.json()).toEqual(await unknown.json());
  });
  it("rejects a missing body and a login from another origin", async () => {
    expect((await login("", "")).status).toBe(400);
    expect((await call("/login", { method: "POST", env, headers: { origin: "https://evil.test" }, body: "{}" })).status).toBe(403);
  });
  it("rejects no token, a garbage token, and a token signed with another secret", async () => {
    expect(await me(null)).toBe(401);
    expect(await me("abc.def")).toBe(401);
    const token = await session();
    expect(await me(token, { ADMIN_SESSION_SECRET: "a-different-secret-that-is-also-32-chars-long" })).toBe(401);
  });
  it("rejects a tampered payload", async () => {
    const [body, signature] = (await session()).split(".");
    const claims = JSON.parse(atob(body.replace(/-/g, "+").replace(/_/g, "/")));
    const forged = btoa(JSON.stringify({ ...claims, e: "amy@aka.test" })).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
    expect(await me(`${forged}.${signature}`)).toBe(401);
  });
  it("rejects an expired token", async () => {
    const token = await session();
    const realNow = Date.now;
    Date.now = () => realNow() + 13 * 3600 * 1000;
    try {
      expect(await me(token)).toBe(401);
    } finally {
      Date.now = realNow;
    }
  });
  it("locks an editor out as soon as they are removed from the list", async () => {
    const token = await session();
    expect(await me(token)).toBe(200);
    expect(await me(token, { ADMIN_USERS: await makeUserEntry("amy@aka.test", "another long passphrase") })).toBe(401);
  });
  it("refuses to sign anyone in when the session secret is missing or too short", async () => {
    expect((await login("ed@aka.test", "correct horse battery", { ADMIN_SESSION_SECRET: "short" })).status).toBe(503);
    expect(await me(await session(), { ADMIN_SESSION_SECRET: "" })).toBe(401);
  });
  it("blocks repeated wrong passwords from one address, even for the right password afterwards", async () => {
    const ip = { "cf-connecting-ip": "203.0.113.9" };
    for (let i = 0; i < 8; i++) expect((await login("ed@aka.test", "wrong", {}, ip)).status).toBe(401);
    const blocked = await login("ed@aka.test", "correct horse battery", {}, ip);
    expect(blocked.status).toBe(429);
    expect(((await blocked.json()) as Json).retryAfterSeconds).toBeGreaterThan(0);
    // Another address is not affected.
    expect((await login("amy@aka.test", "another long passphrase", {}, { "cf-connecting-ip": "203.0.113.10" })).status).toBe(200);
  });
  it("lets the browser send the Authorization header from the dashboard (CORS preflight)", async () => {
    const res = await call("/content", { method: "OPTIONS", env, headers: { "access-control-request-method": "GET", "access-control-request-headers": "authorization" } });
    expect(res.headers.get("access-control-allow-headers")?.toLowerCase()).toContain("authorization");
    expect(res.headers.get("access-control-allow-origin")).toBe(ORIGIN);
    expect(res.headers.get("access-control-allow-credentials")).toBeNull();
  });
  it("still requires a session for every other route", async () => {
    expect((await call("/content", { env })).status).toBe(401);
  });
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
    expect(items.map((i: { name: string }) => i.name).sort()).toEqual(["faq", "process", "projects", "services", "settings", "stats", "testimonials"]);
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
    expect((await call("/leads/1", { method: "PATCH", body: JSON.stringify({ status: "lost" }) })).status).toBe(400);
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
    expect((await call("/leads?status=lost")).status).toBe(400);
    expect((await (await call("/leads?q=l4")).json()).items.map((l: { name: string }) => l.name)).toEqual(["L4"]);
  });
  it("saves a trimmed note, with or without a status change", async () => {
    await getMemoryStore().addLead(lead);
    expect((await call("/leads/1", { method: "PATCH", body: JSON.stringify({ note: "  called Tuesday  " }) })).status).toBe(200);
    expect(getMemoryStore().leads[0].note).toBe("called Tuesday");
    expect(getMemoryStore().leads[0].status).toBe("new");
    expect((await call("/leads/1", { method: "PATCH", body: JSON.stringify({ status: "closed", note: "won" }) })).status).toBe(200);
    expect(getMemoryStore().leads[0]).toMatchObject({ status: "closed", note: "won" });
  });
  it("sets, clears and checks a reminder, and lists it on its day", async () => {
    await getMemoryStore().addLead({ ...lead, status: "contacted" });
    const patch = (body: unknown) => call("/leads/1", { method: "PATCH", body: JSON.stringify(body) });
    expect((await patch({ remindOn: "2030-02-01" })).status).toBe(200);
    const today = async (day: string) => (await (await call(`/leads/today?day=${day}`)).json()) as { items: { ipHash?: string }[]; total: number };
    expect((await today("2030-01-31")).total).toBe(0);
    const due = await today("2030-02-01");
    expect(due.total).toBe(1);
    expect(due.items[0].ipHash).toBeUndefined();
    expect((await patch({ remindOn: null })).status).toBe(200);
    expect((await today("2030-02-01")).total).toBe(0);
    for (const remindOn of ["2030-02-31", "tomorrow", 5, ""]) expect((await patch({ remindOn })).status).toBe(400);
    expect((await call("/leads/today")).status).toBe(400);
  });
  it("adds and removes dated notes, and opens one request", async () => {
    await getMemoryStore().addLead(lead);
    const add = (text: unknown, id = "1") => call(`/leads/${id}/notes`, { method: "POST", body: JSON.stringify({ text }) });
    const saved = await (await add("  wants a visit ")).json();
    expect(saved.note).toMatchObject({ text: "wants a visit" });
    expect(saved.note.by).toContain("@");
    const opened = (await (await call("/leads/1")).json()).lead;
    expect(opened.notes).toHaveLength(1);
    expect(opened.ipHash).toBeUndefined();
    const csv = await (await call("/export/leads")).text();
    expect(csv).toContain("wants a visit");
    expect((await call(`/leads/1/notes/${encodeURIComponent(saved.note.at)}`, { method: "DELETE" })).status).toBe(200);
    expect((await (await call("/leads/1")).json()).lead.notes).toHaveLength(0);
    for (const text of ["", "  ", 5, "x".repeat(501)]) expect((await add(text)).status).toBe(400);
    expect((await add("hi", "99")).status).toBe(404);
    expect((await call("/leads/99")).status).toBe(404);
    expect((await call("/leads/1/notes/nonsense", { method: "DELETE" })).status).toBe(400);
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
  it("a save starts a site build, and a failed start never fails the save", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 204 })));
    const data = { items: [{ target: 5, label: "Homes", icon: "building" }] };
    const save = (expectedUpdatedAt: string | null) =>
      call("/content/stats", { method: "PUT", env: gh, body: JSON.stringify({ data, expectedUpdatedAt }) });
    const first = await save(null);
    expect(first.status).toBe(200);
    expect(fetch).toHaveBeenCalledTimes(1);
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("GitHub is down"); }));
    expect((await save((await first.json()).updatedAt)).status).toBe(200);
  });
  it("a rejected save starts no build", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 204 })));
    const res = await call("/content/stats", { method: "PUT", env: gh, body: JSON.stringify({ data: { items: [] }, expectedUpdatedAt: null }) });
    expect(res.status).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });
});
