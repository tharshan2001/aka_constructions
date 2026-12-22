import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/index";
import { slugify, sniff } from "../src/media";
import { getMemoryStore, resetMemoryStore } from "../src/store";

const ORIGIN = "https://site.test";
const ENV = {
  STORE: "memory", ALLOWED_ORIGINS: ORIGIN, ADMIN_DEV_EMAIL: "ed@aka.test",
};

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 9, 9, 9, 9, 0x57, 0x45, 0x42, 0x50, 1]);
const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');

const upload = (bytes: Uint8Array, filename = "My Photo.png", env: Record<string, string> = ENV, extra: Record<string, string> = {}) => {
  const form = new FormData();
  form.set("file", new File([bytes], filename, { type: "image/png" }));
  for (const [k, v] of Object.entries(extra)) form.set(k, v);
  return app.request("/api/admin/media", { method: "POST", headers: { origin: ORIGIN }, body: form }, env);
};
const list = (env: Record<string, string> = ENV) => app.request("/api/admin/media", { headers: { origin: ORIGIN } }, env);


const picture = (name: string) => app.request(`/api/media/${name}`, { headers: { origin: "https://anywhere.test" } }, ENV);
const nameOf = (url: string) => url.split("/").pop()!;

beforeEach(() => resetMemoryStore());

describe("file sniffing", () => {
  it("recognises the allowed formats by their bytes", () => {
    expect(sniff(png)).toBe("png");
    expect(sniff(jpg)).toBe("jpg");
    expect(sniff(webp)).toBe("webp");
  });
  it("refuses svg, html and empty files", () => {
    expect(sniff(svg)).toBeNull();
    expect(sniff(new TextEncoder().encode("<html>"))).toBeNull();
    expect(sniff(new Uint8Array())).toBeNull();
  });
  it("makes safe file names", () => {
    expect(slugify("My Photo (final).PNG")).toBe("my-photo-final");
    expect(slugify("../../etc/passwd")).toBe("etc-passwd");
    expect(slugify("日本語.png")).toBe("image");
  });
});

describe("POST /api/admin/media", () => {
  it("needs an editor", async () => {
    expect((await upload(png, "a.png", { ...ENV, ADMIN_DEV_EMAIL: "" })).status).toBe(401);
    expect(getMemoryStore().media.size).toBe(0);
  });
  it("stores a valid image under a content-addressed name and returns a full address", async () => {
    const res = await upload(png, "My Photo.png");
    expect(res.status).toBe(201);
    const body = (await res.json()) as { url: string; existed: boolean; size: number };
    expect(body.url).toMatch(/^https?:\/\/[^/]+\/api\/media\/my-photo-[0-9a-f]{8}\.png$/);
    expect(body.existed).toBe(false);
    expect(body.size).toBe(png.length);
    const saved = [...getMemoryStore().media.values()][0];
    expect(saved.createdBy).toBe("ed@aka.test");
    expect([...saved.data]).toEqual([...png]);
  });
  it("treats an identical picture as already uploaded, without storing it twice", async () => {
    await upload(jpg, "a.jpg");
    const again = await upload(jpg, "a.jpg");
    expect(again.status).toBe(200);
    expect(((await again.json()) as { existed: boolean }).existed).toBe(true);
    expect(getMemoryStore().media.size).toBe(1);
  });
  it("gives different pictures different names even with the same file name", async () => {
    await upload(jpg, "same.jpg");
    await upload(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 9, 9, 9]), "same.jpg");
    expect(getMemoryStore().media.size).toBe(2);
  });
  it("names by what the bytes are, not what the file claims", async () => {
    const body = (await (await upload(jpg, "sneaky.png")).json()) as { url: string };
    expect(body.url).toMatch(/\.jpg$/);
  });
  it("rejects svg and other non-images", async () => {
    expect((await upload(svg, "x.svg")).status).toBe(415);
    expect(getMemoryStore().media.size).toBe(0);
  });
  it("rejects files over 1.5 MB", async () => {
    const big = new Uint8Array(1.5 * 1024 * 1024 + 1);
    big.set(png);
    expect((await upload(big, "big.png")).status).toBe(413);
    expect(getMemoryStore().media.size).toBe(0);
  });
  it("rejects a request with no file", async () => {
    const res = await app.request("/api/admin/media", { method: "POST", headers: { origin: ORIGIN }, body: new FormData() }, ENV);
    expect(res.status).toBe(400);
  });
  it("blocks uploads from another origin", async () => {
    const form = new FormData();
    form.set("file", new File([png], "a.png"));
    expect((await app.request("/api/admin/media", { method: "POST", headers: { origin: "https://evil.test" }, body: form }, ENV)).status).toBe(403);
  });
});

describe("GET /api/admin/media", () => {
  it("lists uploaded pictures, newest first, with full addresses and no bytes", async () => {
    await upload(png, "first.png");
    await new Promise((r) => setTimeout(r, 5));
    await upload(webp, "second.webp");
    const body = (await (await list()).json()) as { items: Record<string, unknown>[]; total: number };
    expect(body.total).toBe(2);
    expect(body.items.map((i) => String(i.name).split("-")[0])).toEqual(["second", "first"]);
    expect(String(body.items[0].url)).toMatch(/^https?:\/\/.+\/api\/media\/second-/);
    expect(body.items[0]).not.toHaveProperty("data");
  });
  it("pages the list on the server", async () => {
    for (let i = 0; i < 5; i++) {
      await upload(new Uint8Array([0xff, 0xd8, 0xff, i]), `p${i}.jpg`);
      await new Promise((r) => setTimeout(r, 2));
    }
    const res = await app.request("/api/admin/media?page=2&pageSize=2", { headers: { origin: ORIGIN } }, ENV);
    const body = (await res.json()) as { items: { name: string }[]; total: number; page: number };
    expect(body).toMatchObject({ total: 5, page: 2 });
    expect(body.items.map((i) => i.name.split("-")[0])).toEqual(["p2", "p1"]);
  });
  it("is an empty list before the first upload", async () => {
    expect(((await (await list()).json()) as { items: unknown[] }).items).toEqual([]);
  });
  it("needs an editor", async () => {
    expect((await list({ ...ENV, ADMIN_DEV_EMAIL: "" })).status).toBe(401);
  });
});

describe("GET /api/media/:name (public)", () => {
  it("serves the exact bytes with the right type and long-lived caching, no sign-in", async () => {
    const { url } = (await (await upload(png, "site.png")).json()) as { url: string };
    const res = await picture(nameOf(url));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("cache-control")).toContain("immutable");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("cross-origin-resource-policy")).toBe("cross-origin");
    expect([...new Uint8Array(await res.arrayBuffer())]).toEqual([...png]);
  });
  it("serves each format with its own type", async () => {
    const { url } = (await (await upload(webp, "w.webp")).json()) as { url: string };
    expect((await picture(nameOf(url))).headers.get("content-type")).toBe("image/webp");
  });
  it("is 404 for a name that does not exist", async () => {
    expect((await picture("nothing-00000000.png")).status).toBe(404);
  });
  it("refuses names that are not made by the uploader", async () => {
    for (const bad of ["..%2F..%2Fetc%2Fpasswd", "x.png", "a-1234567.png", "A-12345678.png", "a-12345678.svg", "a-12345678.png.html"]) {
      expect((await picture(bad)).status).toBe(404);
    }
  });
  it("does not expose who uploaded it", async () => {
    const { url } = (await (await upload(png, "p.png")).json()) as { url: string };
    const res = await picture(nameOf(url));
    expect([...res.headers.values()].join(" ")).not.toContain("ed@aka.test");
  });
});
