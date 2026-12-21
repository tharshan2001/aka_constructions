import { beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../src/index";
import { slugify, sniff } from "../src/media";
import { resetMemoryStore } from "../src/store";

const ORIGIN = "https://site.test";
const ENV = {
  STORE: "memory", ALLOWED_ORIGINS: ORIGIN, ADMIN_DEV_EMAIL: "ed@aka.test",
  GITHUB_REPO: "own/repo", GITHUB_MEDIA_TOKEN: "tok",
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

type Call = [string, RequestInit | undefined];
const calls = () => (fetch as unknown as { mock: { calls: Call[] } }).mock.calls;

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
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init?: RequestInit) => (init?.method === "PUT" ? new Response("{}", { status: 201 }) : new Response("{}", { status: 404 }))));
  });

  it("is 501 until storage is configured", async () => {
    expect((await upload(png, "a.png", { ...ENV, GITHUB_MEDIA_TOKEN: "" })).status).toBe(501);
  });
  it("needs an editor", async () => {
    expect((await upload(png, "a.png", { ...ENV, ADMIN_DEV_EMAIL: "" })).status).toBe(401);
  });
  it("commits a valid image under a content-addressed name", async () => {
    const res = await upload(png, "My Photo.png");
    expect(res.status).toBe(201);
    const body = (await res.json()) as { url: string; existed: boolean };
    expect(body.url).toMatch(/^\/uploads\/my-photo-[0-9a-f]{8}\.png$/);
    expect(body.existed).toBe(false);
    const [url, init] = calls().find(([, i]) => i?.method === "PUT")!;
    expect(url).toContain("/repos/own/repo/contents/public/uploads/my-photo-");
    const sent = JSON.parse(init!.body as string);
    expect(sent.branch).toBe("main");
    expect(atob(sent.content)).toBe(String.fromCharCode(...png));
    expect(sent.message).not.toContain("ed@aka.test");
    expect((init!.headers as Record<string, string>).Authorization).toBe("Bearer tok");
  });
  it("treats an identical picture as already uploaded, without committing again", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 200 })));
    const body = (await (await upload(jpg, "a.jpg")).json()) as { existed: boolean };
    expect(body.existed).toBe(true);
    expect(calls().some(([, i]) => i?.method === "PUT")).toBe(false);
  });
  it("names by what the bytes are, not what the file claims", async () => {
    const body = (await (await upload(jpg, "sneaky.png")).json()) as { url: string };
    expect(body.url).toMatch(/\.jpg$/);
  });
  it("rejects svg and other non-images", async () => {
    expect((await upload(svg, "x.svg")).status).toBe(415);
    expect(calls().length).toBe(0);
  });
  it("rejects files over 1.5 MB", async () => {
    const big = new Uint8Array(1.5 * 1024 * 1024 + 1);
    big.set(png);
    expect((await upload(big, "big.png")).status).toBe(413);
  });
  it("rejects a request with no file", async () => {
    const res = await app.request("/api/admin/media", { method: "POST", headers: { origin: ORIGIN }, body: new FormData() }, ENV);
    expect(res.status).toBe(400);
  });
  it("reports storage failures without leaking details", async () => {
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init?: RequestInit) => (init?.method === "PUT" ? new Response("secret detail", { status: 403 }) : new Response("{}", { status: 404 }))));
    const res = await upload(png);
    expect(res.status).toBe(502);
    expect(await res.text()).not.toContain("secret detail");
  });
  it("blocks uploads from another origin", async () => {
    const form = new FormData();
    form.set("file", new File([png], "a.png"));
    expect((await app.request("/api/admin/media", { method: "POST", headers: { origin: "https://evil.test" }, body: form }, ENV)).status).toBe(403);
  });
});

describe("GET /api/admin/media", () => {
  it("lists images only, newest names first", async () => {
    vi.stubGlobal("fetch", vi.fn(async () =>
      new Response(JSON.stringify([
        { name: ".gitkeep", size: 0, type: "file" },
        { name: "a-11111111.webp", size: 10, type: "file" },
        { name: "notes.txt", size: 5, type: "file" },
        { name: "b-22222222.jpg", size: 20, type: "file" },
        { name: "sub", size: 0, type: "dir" },
      ])),
    ));
    const body = (await (await list()).json()) as { items: { name: string; url: string }[] };
    expect(body.items.map((i) => i.name)).toEqual(["b-22222222.jpg", "a-11111111.webp"]);
    expect(body.items[0].url).toBe("/uploads/b-22222222.jpg");
  });
  it("pages the list on the server", async () => {
    const files = Array.from({ length: 5 }, (_, i) => ({ name: `p${i}-1111111${i}.webp`, size: 1, type: "file" }));
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(files))));
    const res = await app.request("/api/admin/media?page=2&pageSize=2", { headers: { origin: ORIGIN } }, ENV);
    const body = (await res.json()) as { items: { name: string }[]; total: number; page: number };
    expect(body).toMatchObject({ total: 5, page: 2 });
    expect(body.items.map((i) => i.name)).toEqual(["p2-11111112.webp", "p1-11111111.webp"]);
  });
  it("is an empty list when the folder does not exist yet", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 404 })));
    expect(((await (await list()).json()) as { items: unknown[] }).items).toEqual([]);
  });
});
