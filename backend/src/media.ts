import { Hono } from "hono";
import type { Env } from "./env";
import { pageParams } from "./paging";

/** Same ceiling as the CI check in scripts/validate-content.mjs, so an upload can never fail the build. */
export const MAX_IMAGE_BYTES = 1.5 * 1024 * 1024;
const FOLDER = "public/uploads";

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

const configured = (env: Env) => !!(env.GITHUB_REPO && env.GITHUB_MEDIA_TOKEN);
const github = (env: Env, path: string, init: RequestInit = {}) =>
  fetch(`${env.GITHUB_API_URL || "https://api.github.com"}/repos/${env.GITHUB_REPO}/contents/${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${env.GITHUB_MEDIA_TOKEN}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "aka-api",
      ...init.headers,
    },
  });

export const media = new Hono<{ Bindings: Env }>();

/** Images already in the repo. They go live on the next Publish, like every other change. */
media.get("/", async (c) => {
  if (!configured(c.env)) return c.json({ ok: false, error: "media_not_configured" }, 501);
  const ref = encodeURIComponent(c.env.GITHUB_REF || "main");
  const response = await github(c.env, `${FOLDER}?ref=${ref}`).catch(() => null);
  if (response?.status === 404) return c.json({ ok: true, items: [], total: 0, page: 1, pageSize: 24 });
  if (!response?.ok) return c.json({ ok: false, error: "storage_unavailable" }, 502);
  const files = (await response.json()) as { name: string; size: number; type: string }[];
  const items = files
    .filter((f) => f.type === "file" && /\.(webp|jpe?g|png)$/i.test(f.name))
    .map((f) => ({ name: f.name, size: f.size, url: `/uploads/${f.name}` }))
    .reverse();
  // GitHub lists the whole folder in one reply (up to 1,000 files), so the Worker slices it into pages.
  const { page, pageSize, skip } = pageParams((k) => c.req.query(k), 24, 100);
  return c.json({ ok: true, items: items.slice(skip, skip + pageSize), total: items.length, page, pageSize });
});

media.post("/", async (c) => {
  if (!configured(c.env)) return c.json({ ok: false, error: "media_not_configured" }, 501);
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
  const path = `${FOLDER}/${name}`;
  const ref = c.env.GITHUB_REF || "main";
  const url = `/uploads/${name}`;

  const existing = await github(c.env, `${path}?ref=${encodeURIComponent(ref)}`).catch(() => null);
  if (existing?.status === 200) return c.json({ ok: true, url, name, size: bytes.length, existed: true });
  if (existing && existing.status !== 404) return c.json({ ok: false, error: "storage_unavailable" }, 502);

  const saved = await github(c.env, path, {
    method: "PUT",
    body: JSON.stringify({ message: `Add ${name} (uploaded from the dashboard)`, content: toBase64(bytes), branch: ref }),
  }).catch(() => null);
  if (!saved?.ok) return c.json({ ok: false, error: "storage_unavailable" }, 502);
  return c.json({ ok: true, url, name, size: bytes.length, existed: false }, 201);
});
