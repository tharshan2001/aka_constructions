import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { makeQuoteSchema } from "../../shared/quote-schema.mjs";
import services from "../../content/services.json";
import { admin } from "./admin";
import { publicMedia } from "./media";
import { publicContent } from "./public-content";
import { runBackup } from "./backup";
import type { Env } from "./env";
import { allowedOrigin, clientNetwork, hashIp, safeEqual, throttle, verifyTurnstile } from "./spam";
import { createStore, type Store } from "./store";

const app = new Hono<{ Bindings: Env }>();
const quoteSchema = makeQuoteSchema(services.items.map((s) => s.title));

const MAX_BODY_BYTES = 10_000;
const RATE_LIMIT_PER_HOUR = 5;
/** Far above a real busy day. It stops a botnet from filling the free database (512 MB) with junk requests. */
const MAX_LEADS_PER_DAY = 500;
const DUPLICATE_WINDOW_MS = 10 * 60 * 1000;

/** Run cleanup after the response is sent (Workers), or inline when there is no ExecutionContext (tests). */
async function defer(c: Context, work: Promise<unknown>) {
  try {
    c.executionCtx.waitUntil(work);
  } catch {
    await work;
  }
}

// The Worker sits behind Cloudflare's cache (wrangler.jsonc), so storing a response must be a decision, never a default:
// leads, sign-ins and errors are all no-store unless a route says otherwise.
app.use("*", async (c, next) => {
  await next();
  if (!c.res.headers.has("Cache-Control")) c.header("Cache-Control", "no-store");
});

app.use(
  "/api/*",
  cors({
    origin: (origin, c) => (origin && allowedOrigin(origin, c.env) ? origin : ""),
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    // The dashboard sends its sign-in token in the Authorization header; no cookies are used.
    allowHeaders: ["Content-Type", "Accept", "Authorization"],
    maxAge: 600,
  }),
);

app.use("/api/*", throttle("API_LIMIT"));

// Anyone can call these without signing in, so they get a tighter limit and may only send a small body.
for (const path of ["/api/quote", "/api/admin/login", "/api/admin/password/forgot", "/api/admin/password/reset"]) {
  app.use(path, throttle("FORM_LIMIT"));
  app.use(path, bodyLimit({ maxSize: MAX_BODY_BYTES, onError: (c) => c.json({ ok: false, error: "too_large" }, 413) }));
}

app.route("/api/admin", admin);
app.route("/api/content", publicContent);
app.route("/api/media", publicMedia);

app.get("/api/health", (c) => c.json({ ok: true, store: c.env.STORE === "memory" ? "memory" : "mongo" }));

app.post("/api/quote", async (c) => {
  const origin = c.req.header("origin");
  if (origin && !allowedOrigin(origin, c.env)) return c.json({ ok: false, error: "forbidden" }, 403);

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
    const ipHash = await hashIp(clientNetwork(c), salt);
    const now = new Date();

    if ((await store.countRecentLeads(ipHash, new Date(now.getTime() - 60 * 60 * 1000))) >= RATE_LIMIT_PER_HOUR) {
      return c.json({ ok: false, error: "rate_limited" }, 429);
    }
    // Same number twice in a few minutes is a double click or a retry: succeed without a second lead.
    if (await store.hasRecentLead(parsed.data.phone, new Date(now.getTime() - DUPLICATE_WINDOW_MS))) {
      return c.json({ ok: true }, 201);
    }
    if ((await store.countLeadsSince(new Date(now.getTime() - 24 * 60 * 60 * 1000))) >= MAX_LEADS_PER_DAY) {
      console.error("quote refused: daily limit for all visitors reached");
      return c.json({ ok: false, error: "unavailable" }, 503);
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
