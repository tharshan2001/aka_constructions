import { Hono, type Context } from "hono";
import { cors } from "hono/cors";
import { makeQuoteSchema } from "../../shared/quote-schema.mjs";
import services from "../../content/services.json";
import { admin } from "./admin";
import { runBackup } from "./backup";
import type { Env } from "./env";
import { fetchGoogleReviews } from "./reviews";
import { allowedOrigin, hashIp, safeEqual, verifyTurnstile } from "./spam";
import { createStore, type Store } from "./store";

const app = new Hono<{ Bindings: Env }>();
const quoteSchema = makeQuoteSchema(services.items.map((s) => s.title));

const MAX_BODY_BYTES = 10_000;
const RATE_LIMIT_PER_HOUR = 5;
const DUPLICATE_WINDOW_MS = 10 * 60 * 1000;

/** Run cleanup after the response is sent (Workers), or inline when there is no ExecutionContext (tests). */
async function defer(c: Context, work: Promise<unknown>) {
  try {
    c.executionCtx.waitUntil(work);
  } catch {
    await work;
  }
}

app.use(
  "/api/*",
  cors({
    origin: (origin, c) => (origin && allowedOrigin(origin, c.env) ? origin : ""),
    allowMethods: ["GET", "POST", "PUT", "PATCH", "OPTIONS"],
    credentials: true,
    allowHeaders: ["Content-Type", "Accept"],
    maxAge: 600,
  }),
);

app.route("/api/admin", admin);

app.get("/api/health", (c) => c.json({ ok: true, store: c.env.STORE === "memory" ? "memory" : "mongo" }));

// Google reviews for the site. Cached for six hours so visitors never spend Places API quota.
app.get("/api/reviews", async (c) => {
  const cache = typeof caches === "undefined" ? undefined : (caches as unknown as { default: Cache }).default;
  const key = new Request(new URL("/api/reviews", c.req.url).toString());
  const hit = await cache?.match(key).catch(() => undefined);
  if (hit) return c.newResponse(hit.body, hit);
  try {
    const payload = await fetchGoogleReviews(c.env);
    if (!payload) return c.json({ ok: true, rating: null, count: 0, mapsUrl: "", reviews: [] });
    const response = c.json(payload, 200, { "Cache-Control": "public, max-age=21600" });
    if (cache) await defer(c, cache.put(key, response.clone()).catch(() => undefined));
    return response;
  } catch (error) {
    console.error("Google reviews failed", error);
    return c.json({ ok: false, error: "unavailable" }, 502);
  }
});

app.post("/api/quote", async (c) => {
  const origin = c.req.header("origin");
  if (origin && !allowedOrigin(origin, c.env)) return c.json({ ok: false, error: "forbidden" }, 403);

  const declared = Number(c.req.header("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) return c.json({ ok: false, error: "too_large" }, 413);

  let raw: Record<string, unknown>;
  try {
    const type = c.req.header("content-type") ?? "";
    raw = type.includes("application/json") ? await c.req.json() : ((await c.req.parseBody()) as Record<string, unknown>);
  } catch {
    return c.json({ ok: false, error: "bad_request" }, 400);
  }
  if (!raw || typeof raw !== "object") return c.json({ ok: false, error: "bad_request" }, 400);

  // Honeypot: real visitors never see this field. Pretend success so bots learn nothing.
  if (raw.botcheck) return c.json({ ok: true }, 201);

  const ip = c.req.header("cf-connecting-ip") ?? "unknown";
  if (!(await verifyTurnstile(c.env, raw["cf-turnstile-response"], ip))) {
    return c.json({ ok: false, error: "captcha_failed" }, 400);
  }

  const parsed = quoteSchema.safeParse(raw);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) errors[String(issue.path[0] ?? "form")] ??= issue.message;
    return c.json({ ok: false, error: "invalid", errors }, 400);
  }

  const salt = c.env.IP_SALT ?? (c.env.STORE === "memory" ? "dev-salt" : "");
  if (!salt) {
    console.error("IP_SALT is not configured");
    return c.json({ ok: false, error: "unavailable" }, 503);
  }

  let store: Store | null = null;
  try {
    store = createStore(c.env);
    const ipHash = await hashIp(ip, salt);
    const now = new Date();

    if ((await store.countRecentLeads(ipHash, new Date(now.getTime() - 60 * 60 * 1000))) >= RATE_LIMIT_PER_HOUR) {
      return c.json({ ok: false, error: "rate_limited" }, 429);
    }
    // Same number twice in a few minutes is a double click or a retry: succeed without a second lead.
    if (await store.hasRecentLead(parsed.data.phone, new Date(now.getTime() - DUPLICATE_WINDOW_MS))) {
      return c.json({ ok: true }, 201);
    }
    await store.addLead({ ...parsed.data, ipHash, status: "new", createdAt: now });
    return c.json({ ok: true }, 201);
  } catch (error) {
    console.error("quote failed", error instanceof Error ? error.message : error);
    return c.json({ ok: false, error: "unavailable" }, 503);
  } finally {
    if (store) await defer(c, store.close());
  }
});

// Diagnostics for the Phase 0 spike. Disabled (404) unless SPIKE_KEY is set and sent.
app.get("/api/_spike", async (c) => {
  const key = c.env.SPIKE_KEY;
  if (!key || !safeEqual(c.req.header("x-spike-key") ?? "", key)) return c.notFound();
  const store = createStore(c.env);
  const started = Date.now();
  try {
    const timings = await store.spike();
    return c.json({ ok: true, wallMs: Date.now() - started, timings });
  } catch (error) {
    return c.json({ ok: false, error: error instanceof Error ? error.message : "failed" }, 500);
  } finally {
    await defer(c, store.close());
  }
});

app.notFound((c) => c.json({ ok: false, error: "not_found" }, 404));
app.onError((error, c) => {
  console.error("unhandled", error.message);
  return c.json({ ok: false, error: "server_error" }, 500);
});

export default {
  fetch: app.fetch,
  // Daily keep-alive: a cheap round trip so the free Atlas cluster never looks idle (plan R3).
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
    const store = createStore(env);
    ctx.waitUntil(
      (async () => {
        try {
          await store.ping();
          console.log("keep-alive ok");
          const status = await runBackup(env, store, "nightly job");
          console.log(`backup ${status.result}: ${status.detail}`);
        } catch (error) {
          console.error("nightly job failed", error instanceof Error ? error.message : error);
        } finally {
          await store.close();
        }
      })(),
    );
  },
};
export { app };
