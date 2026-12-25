import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/index";
import { getMemoryStore, resetMemoryStore } from "../src/store";

const ORIGIN = "https://site.test";
let env: Record<string, unknown>;

/** Behaves like Cloudflare's counter: `max` calls per key. */
const limiter = (max: number) => {
  const seen = new Map<string, number>();
  return { seen, limit: async ({ key }: { key: string }) => ({ success: seen.set(key, (seen.get(key) ?? 0) + 1).get(key)! <= max }) };
};
const send = (path: string, body: string | ReadableStream, ip = "203.0.113.1") =>
  app.request(path, { method: "POST", headers: { origin: ORIGIN, "content-type": "application/json", "cf-connecting-ip": ip }, body, duplex: "half" } as RequestInit, env);
const quote = (n: number, ip: string) => send("/api/quote", JSON.stringify({ name: "Ann", phone: `07790${String(10000 + n)}`, service: "Not sure yet" }), ip);

beforeEach(() => {
  resetMemoryStore();
  env = { STORE: "memory", ALLOWED_ORIGINS: ORIGIN, IP_SALT: "s" };
});

describe("floods", () => {
  it("stops one visitor after the limit, keeps CORS headers on the refusal, and leaves others alone", async () => {
    env.API_LIMIT = limiter(2);
    const get = (ip: string) => app.request("/api/health", { headers: { origin: ORIGIN, "cf-connecting-ip": ip } }, env);
    expect((await get("203.0.113.1")).status).toBe(200);
    expect((await get("203.0.113.1")).status).toBe(200);
    const blocked = await get("203.0.113.1");
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBe("60");
    expect(blocked.headers.get("cache-control")).toBe("no-store");
    expect(blocked.headers.get("access-control-allow-origin")).toBe(ORIGIN);
    expect((await get("203.0.113.2")).status).toBe(200);
  });
  it.each(["/api/quote", "/api/admin/login", "/api/admin/password/forgot", "/api/admin/password/reset"])("limits the public form %s and refuses large bodies", async (path) => {
    env.FORM_LIMIT = limiter(2);
    expect((await send(path, JSON.stringify({ email: "x".repeat(20_000) }))).status).toBe(413);
    // No Content-Length: the size is only known while reading.
    const chunk = new TextEncoder().encode("x".repeat(6_000));
    let left = 4;
    const stream = new ReadableStream({ pull: (ctl) => (left-- > 0 ? ctl.enqueue(chunk) : ctl.close()) });
    expect((await send(path, stream)).status).toBe(413);
    expect((await send(path, "{}")).status).toBe(429);
  });
  it("keeps working when the counter itself fails", async () => {
    env.API_LIMIT = { limit: async () => Promise.reject(new Error("down")) };
    expect((await app.request("/api/health", {}, env)).status).toBe(200);
  });
  it("counts a whole IPv6 network as one visitor", async () => {
    const counter = limiter(99);
    env.API_LIMIT = counter;
    for (const ip of ["2001:db8:1:2::1", "2001:0db8:0001:0002:ffff:1:2:3", "2001:db8:1:2:a::", "2001:db8:1:3::1", "2001:db8::1", "::ffff:203.0.113.7", "203.0.113.7"]) {
      await app.request("/api/health", { headers: { "cf-connecting-ip": ip } }, env);
    }
    expect([...counter.seen]).toEqual([["2001:db8:1:2::/64", 3], ["2001:db8:1:3::/64", 1], ["2001:db8:0:0::/64", 1], ["::ffff:203.0.113.7", 1], ["203.0.113.7", 1]]);
    for (let i = 0; i < 5; i++) expect((await quote(i, `2001:db8:1:2::${i}`)).status).toBe(201);
    expect((await quote(9, "2001:db8:1:2::9")).status).toBe(429);
  });
  it("stops saving quote requests when a day's total is far beyond normal", async () => {
    expect((await quote(1, "203.0.113.1")).status).toBe(201);
    const [lead] = getMemoryStore().leads;
    for (let i = 0; i < 499; i++) getMemoryStore().leads.push({ ...lead, phone: `x${i}`, ipHash: `h${i}` });
    expect((await quote(2, "203.0.113.2")).status).toBe(503);
    expect(getMemoryStore().leads).toHaveLength(500);
  });
  it("sends a picture address with a query back to its one cached address, without touching the database", async () => {
    const res = await app.request("/api/media/house-0123abcd.jpg?x=1", {}, { ...env, STORE: "mongo" });
    expect(res.status).toBe(301);
    expect(res.headers.get("location")).toBe("/api/media/house-0123abcd.jpg");
  });
});
