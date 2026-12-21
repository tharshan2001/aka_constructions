import { beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../src/index";
import { getMemoryStore, resetMemoryStore } from "../src/store";

const ENV = { STORE: "memory", ALLOWED_ORIGINS: "https://site.test", IP_SALT: "test-salt" };
const good = { name: "Asha Rao", phone: "077 977 0444", service: "Design & Build", interest: "", source: "/" };

const post = (body: unknown, headers: Record<string, string> = {}, env: Record<string, string> = ENV) =>
  app.request(
    "/api/quote",
    {
      method: "POST",
      headers: { "content-type": "application/json", "cf-connecting-ip": "1.2.3.4", ...headers },
      body: JSON.stringify(body),
    },
    env,
  );

beforeEach(() => resetMemoryStore());

describe("POST /api/quote", () => {
  it("stores a valid JSON lead and hashes the IP", async () => {
    const res = await post(good, { origin: "https://site.test" });
    expect(res.status).toBe(201);
    expect(res.headers.get("access-control-allow-origin")).toBe("https://site.test");
    const [lead] = getMemoryStore().leads;
    expect(lead).toMatchObject({ name: "Asha Rao", phone: "077 977 0444", service: "Design & Build", status: "new" });
    expect(lead.ipHash).toMatch(/^[0-9a-f]{32}$/);
    expect(JSON.stringify(lead)).not.toContain("1.2.3.4");
  });

  it("accepts form-data like the website form sends", async () => {
    const form = new FormData();
    Object.entries({ ...good, subject: "ignored extra field" }).forEach(([k, v]) => form.set(k, v));
    const res = await app.request("/api/quote", { method: "POST", body: form, headers: { "cf-connecting-ip": "1.2.3.4" } }, ENV);
    expect(res.status).toBe(201);
    expect(getMemoryStore().leads).toHaveLength(1);
  });

  it("defaults the service to 'Not sure yet'", async () => {
    await post({ name: "A", phone: "0779770444" });
    expect(getMemoryStore().leads[0].service).toBe("Not sure yet");
  });

  it.each([
    [{ ...good, name: "  " }, "name"],
    [{ ...good, phone: "abc" }, "phone"],
    [{ ...good, phone: "12" }, "phone"],
    [{ ...good, service: "Hack the planet" }, "service"],
    [{ ...good, source: "https://evil.test" }, "source"],
    [{ ...good, channel: "<script>" }, "channel"],
    [{ ...good, campaign: "x".repeat(101) }, "campaign"],
  ])("rejects bad input %#", async (body, field) => {
    const res = await post(body);
    expect(res.status).toBe(400);
    const json = (await res.json()) as { errors: Record<string, string> };
    expect(Object.keys(json.errors)).toContain(field);
    expect(getMemoryStore().leads).toHaveLength(0);
  });

  it("keeps how the visitor found the site, and works without it", async () => {
    await post({ ...good, channel: "google", campaign: "spring offer" });
    await post({ ...good, phone: "0771111111" });
    const [first, second] = getMemoryStore().leads;
    expect(first.channel).toBe("google");
    expect(first.campaign).toBe("spring offer");
    expect(second.channel).toBe("");
  });

  it("silently drops honeypot submissions", async () => {
    const res = await post({ ...good, botcheck: "on" });
    expect(res.status).toBe(201);
    expect(getMemoryStore().leads).toHaveLength(0);
  });

  it("rejects other origins", async () => {
    const res = await post(good, { origin: "https://evil.test" });
    expect(res.status).toBe(403);
    expect(getMemoryStore().leads).toHaveLength(0);
  });

  it("rejects oversized bodies", async () => {
    const res = await post(good, { "content-length": "50000" });
    expect(res.status).toBe(413);
  });

  it("ignores a duplicate number within minutes (double click)", async () => {
    await post(good);
    const res = await post(good);
    expect(res.status).toBe(201);
    expect(getMemoryStore().leads).toHaveLength(1);
  });

  it("rate-limits one IP to 5 leads an hour", async () => {
    for (let i = 0; i < 5; i++) expect((await post({ ...good, phone: `07797704${10 + i}` })).status).toBe(201);
    const res = await post({ ...good, phone: "0779770499" });
    expect(res.status).toBe(429);
    expect(getMemoryStore().leads).toHaveLength(5);
    // a different visitor is unaffected
    expect((await post({ ...good, phone: "0779770488" }, { "cf-connecting-ip": "9.9.9.9" })).status).toBe(201);
  });

  it("fails closed with 503 when there is no database configured", async () => {
    const res = await post(good, {}, { ALLOWED_ORIGINS: "https://site.test", IP_SALT: "x" });
    expect(res.status).toBe(503);
  });

  it("requires a valid Turnstile token when a secret is set", async () => {
    const env = { ...ENV, TURNSTILE_SECRET: "secret" };
    expect((await post(good, {}, env)).status).toBe(400); // no token
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: true })));
    vi.stubGlobal("fetch", fetchMock);
    expect((await post({ ...good, "cf-turnstile-response": "tok" }, {}, env)).status).toBe(201);
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ success: false })));
    expect((await post({ ...good, phone: "0779770400", "cf-turnstile-response": "bad" }, {}, env)).status).toBe(400);
    vi.unstubAllGlobals();
  });
});

describe("other routes", () => {
  it("health works without touching the database", async () => {
    const res = await app.request("/api/health", {}, ENV);
    expect(await res.json()).toEqual({ ok: true, store: "memory" });
  });
  it("spike route is hidden without the key", async () => {
    expect((await app.request("/api/_spike", {}, ENV)).status).toBe(404);
    expect((await app.request("/api/_spike", { headers: { "x-spike-key": "x" } }, { ...ENV, SPIKE_KEY: "right" })).status).toBe(404);
    expect((await app.request("/api/_spike", { headers: { "x-spike-key": "right" } }, { ...ENV, SPIKE_KEY: "right" })).status).toBe(200);
  });
});
