import { Hono } from "hono";
import type { Env } from "./env";
import { pageParams } from "./paging";
import { createStore, type MediaKind, type Store } from "./store";

/** Same ceiling as the CI check in scripts/validate-content.mjs, so an upload can never fail the build. */
export const MAX_IMAGE_BYTES = 1.5 * 1024 * 1024;

/** Identifies the file by its bytes, not its name or the type the browser claims. SVG is refused on purpose (it can carry scripts). */
export function sniff(bytes: Uint8Array): "webp" | "jpg" | "png" | null {
  const at = (i: number, ...expected: number[]) => expected.every((b, k) => bytes[i + k] === b);
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return "webp";
  if (at(0, 0xff, 0xd8, 0xff)) return "jpg";
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "png";
  return null;
}

export const slugify = (name: string) =>
  name
    .replace(/\.[a-z0-9]{1,5}$/i, "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "image";

export function toBase64(bytes: Uint8Array) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

async function shortHash(bytes: Uint8Array) {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return [...digest.slice(0, 4)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const MIME: Record<MediaKind, string> = { webp: "image/webp", jpg: "image/jpeg", png: "image/png" };
const NAME = /^[a-z0-9-]{1,60}-[0-9a-f]{8}\.(webp|jpg|png)$/;

/** Full address of a stored picture. Absolute, because the website and this Worker live on different hosts. */
const urlFor = (request: Request, name: string) => `${new URL(request.url).origin}/api/media/${name}`;

/** Editor routes, mounted under /api/admin/media (the sign-in check and the store come from the admin middleware). */
export const media = new Hono<{ Bindings: Env; Variables: { email: string; store: Store } }>();

media.get("/", async (c) => {
  const { page, pageSize, skip } = pageParams((k) => c.req.query(k), 24, 100);
  const { items, total } = await c.get("store").listMedia(skip, pageSize);
  return c.json({
    ok: true,
    items: items.map((f) => ({ name: f.name, size: f.size, url: urlFor(c.req.raw, f.name) })),
    total,
    page,
    pageSize,
  });
});

media.post("/", async (c) => {
  if (Number(c.req.header("content-length") ?? 0) > MAX_IMAGE_BYTES + 100_000) return c.json({ ok: false, error: "too_large" }, 413);

  const form = await c.req.parseBody().catch(() => null);
  const file = form?.file;
  if (!(file instanceof File)) return c.json({ ok: false, error: "bad_request" }, 400);
  if (file.size > MAX_IMAGE_BYTES) return c.json({ ok: false, error: "too_large" }, 413);

  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniff(bytes);
  if (!type) return c.json({ ok: false, error: "unsupported_type" }, 415);

  // The hash in the name makes the file content-addressed: the same picture twice is one file, and a
  // different picture can never overwrite an existing one.
  const name = `${slugify(typeof form?.name === "string" && form.name ? form.name : file.name)}-${await shortHash(bytes)}.${type}`;
  const created = await c.get("store").putMedia({ name, type, size: bytes.length, data: bytes, createdAt: new Date(), createdBy: c.get("email") });
  return c.json({ ok: true, url: urlFor(c.req.raw, name), name, size: bytes.length, existed: !created }, created ? 201 : 200);
});

/**
 * The pictures themselves, mounted at /api/media/:name with no sign-in: they are shown on the public website.
 * A name is made of its content hash, so a cached copy can never go stale.
 */
export const publicMedia = new Hono<{ Bindings: Env }>();

publicMedia.get("/:name", async (c) => {
  const name = c.req.param("name");
  if (!NAME.test(name)) return c.notFound();
  // Each "?x=1" would be a separate cached copy, read from the database again. Pictures have one address only.
  const url = new URL(c.req.url);
  if (url.search) return c.redirect(url.pathname, 301);
  const store = createStore(c.env);
  try {
    const file = await store.getMedia(name);
    if (!file) return c.notFound();
    return new Response(file.data, {
      headers: {
        "Content-Type": MIME[file.type],
        "Content-Length": String(file.data.length),
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        "Cross-Origin-Resource-Policy": "cross-origin",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch (error) {
    console.error("media read failed", error instanceof Error ? error.message : error);
    return c.json({ ok: false, error: "unavailable" }, 503);
  } finally {
    try {
      c.executionCtx.waitUntil(store.close());
    } catch {
      await store.close();
    }
  }
});
