import { Hono } from "hono";
import { contentSchemas } from "../../shared/content-schemas.mjs";
import type { Env } from "./env";
import { createStore } from "./store";

/**
 * The website's live content. The public pages are built once with a copy of the content baked in, then ask this
 * route for whatever editors have saved since, so a save in the dashboard shows up on the site within seconds and
 * needs no rebuild (and no GitHub).
 *
 * Only sections an editor has saved (and that still pass the content rules) are returned. Anything else stays as
 * built, so this can never make the site show less than the build does. Everything here is already public on the website.
 */
export const publicContent = new Hono<{ Bindings: Env }>();

const NAMES = Object.keys(contentSchemas);
const TTL_MS = 10_000;

// One Mongo connection costs far more than a cached answer, and the isolate is reused between visitors.
let cached: { at: number; body: string } | null = null;

export function resetPublicContentCache() {
  cached = null;
}

publicContent.get("/", async (c) => {
  const headers = { "Content-Type": "application/json", "Cache-Control": "public, max-age=10, stale-while-revalidate=60" };
  if (cached && Date.now() - cached.at < TTL_MS) return new Response(cached.body, { headers });

  const store = createStore(c.env);
  try {
    const content: Record<string, unknown> = {};
    let updatedAt = 0;
    await Promise.all(
      NAMES.map(async (name) => {
        const doc = await store.getContent(name);
        if (!doc) return;
        // The same check the dashboard applies on save. It also fills in fields added after this was saved (for
        // example googleReviews), and a section that no longer passes is left out so the site keeps its built copy.
        const checked = contentSchemas[name as keyof typeof contentSchemas].safeParse(doc.data);
        if (!checked.success) return;
        content[name] = checked.data;
        updatedAt = Math.max(updatedAt, doc.updatedAt.getTime());
      }),
    );
    const body = JSON.stringify({ ok: true, updatedAt: updatedAt ? new Date(updatedAt).toISOString() : null, content });
    cached = { at: Date.now(), body };
    return new Response(body, { headers });
  } catch (error) {
    console.error("public content failed", error instanceof Error ? error.message : error);
    // The site treats any failure as "keep the built content", so say so plainly and do not cache it.
    return c.json({ ok: false, error: "unavailable" }, 503);
  } finally {
    try {
      c.executionCtx.waitUntil(store.close());
    } catch {
      await store.close();
    }
  }
});
