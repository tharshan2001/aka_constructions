import { Hono, type Context } from "hono";
import { z } from "zod";
import { contentSchemas } from "../../shared/content-schemas.mjs";
import projects from "../../content/projects.json";
import services from "../../content/services.json";
import testimonials from "../../content/testimonials.json";
import stats from "../../content/stats.json";
import process_ from "../../content/process.json";
import faq from "../../content/faq.json";
import settings from "../../content/settings.json";
import { authenticate, checkPassword, createSession } from "./admin-auth";
import { readBackupStatus, runBackup } from "./backup";
import { media } from "./media";
import { pageParams } from "./paging";
import { purgePublicContent } from "./public-content";
import type { Env } from "./env";
import { allowedOrigin, hashIp } from "./spam";
import { ConflictError, createStore, type Lead, type Store } from "./store";

type Vars = { email: string; store: Store };

/** Committed JSON is the seed and the offline fallback: used until an editor saves a name for the first time. */
const SEED: Record<string, unknown> = { projects, services, testimonials, stats, process: process_, faq, settings };
const NAMES = Object.keys(contentSchemas);
const LEAD_STATUSES: Lead["status"][] = ["new", "contacted", "closed"];
const PUBLISH_COOLDOWN_MS = 5 * 60 * 1000;

export const admin = new Hono<{ Bindings: Env; Variables: Vars }>();

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_PER_IP = 8;
const LOGIN_MAX_PER_EMAIL = 20;

// Sign-in. This is the only /api/admin route that does not need a session, so it is registered before the check below.
admin.post("/login", async (c) => {
  const origin = c.req.header("origin");
  if (!origin || !allowedOrigin(origin, c.env)) return c.json({ ok: false, error: "forbidden" }, 403);

  const body = (await c.req.json().catch(() => null)) as { email?: unknown; password?: unknown } | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!email || !password || email.length > 200 || password.length > 200) return c.json({ ok: false, error: "invalid" }, 400);

  const salt = c.env.IP_SALT ?? (c.env.STORE === "memory" ? "dev-salt" : "");
  if (!salt) return c.json({ ok: false, error: "unavailable" }, 503);

  const store = createStore(c.env);
  try {
    const ipKey = `ip:${await hashIp(c.req.header("cf-connecting-ip") ?? "unknown", salt)}`;
    const emailKey = `email:${await hashIp(email, salt)}`;
    const since = new Date(Date.now() - LOGIN_WINDOW_MS);
    if ((await store.countLoginFailures(ipKey, since)) >= LOGIN_MAX_PER_IP || (await store.countLoginFailures(emailKey, since)) >= LOGIN_MAX_PER_EMAIL) {
      return c.json({ ok: false, error: "rate_limited", message: "Too many attempts. Wait 15 minutes and try again.", retryAfterSeconds: LOGIN_WINDOW_MS / 1000 }, 429);
    }

    const editor = await checkPassword(c.env, email, password);
    const session = editor ? await createSession(c.env, editor) : null;
    if (editor && !session) {
      console.error("ADMIN_SESSION_SECRET is missing or shorter than 32 characters");
      return c.json({ ok: false, error: "unavailable" }, 503);
    }
    if (!editor || !session) {
      const now = new Date();
      await store.recordLoginFailure(ipKey, now);
      await store.recordLoginFailure(emailKey, now);
      return c.json({ ok: false, error: "bad_login", message: "That email and password do not match." }, 401);
    }
    return c.json({ ok: true, email: editor, token: session.token, expiresAt: session.expiresAt });
  } finally {
    try {
      c.executionCtx.waitUntil(store.close());
    } catch {
      await store.close();
    }
  }
});

admin.use("*", async (c, next) => {
  // Changes must come from our own site. The session token is not a cookie, but this also keeps stray tools out.
  if (c.req.method !== "GET" && c.req.method !== "OPTIONS") {
    const origin = c.req.header("origin");
    if (!origin || !allowedOrigin(origin, c.env)) return c.json({ ok: false, error: "forbidden" }, 403);
  }
  const email = await authenticate(c.req.raw, c.env);
  if (!email) return c.json({ ok: false, error: "unauthorized" }, 401);
  c.set("email", email);
  const store = createStore(c.env);
  c.set("store", store);
  try {
    await next();
  } finally {
    try {
      c.executionCtx.waitUntil(store.close());
    } catch {
      await store.close();
    }
  }
});

admin.route("/media", media);

const knownName = (name: string): name is keyof typeof contentSchemas => NAMES.includes(name);

function validate(name: keyof typeof contentSchemas, data: unknown) {
  const result = contentSchemas[name].safeParse(data);
  if (result.success) return { ok: true as const, data: result.data };
  const errors = result.error.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
  return { ok: false as const, errors };
}

const parseDate = (value: unknown) => {
  if (value === null || value === undefined) return null;
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? undefined : date;
};

admin.get("/me", (c) => c.json({ ok: true, email: c.get("email") }));

admin.get("/content", async (c) => {
  const store = c.get("store");
  const items = await Promise.all(
    NAMES.map(async (name) => {
      const doc = await store.getContent(name);
      return { name, source: doc ? "database" : "seed", updatedAt: doc?.updatedAt ?? null, updatedBy: doc?.updatedBy ?? null };
    }),
  );
  return c.json({ ok: true, items });
});

admin.get("/content/:name", async (c) => {
  const name = c.req.param("name");
  if (!knownName(name)) return c.json({ ok: false, error: "not_found" }, 404);
  const doc = await c.get("store").getContent(name);
  return c.json({
    ok: true,
    name,
    source: doc ? "database" : "seed",
    data: doc ? doc.data : SEED[name],
    // The admin form is generated from this, so a new field is one edit in shared/content-schemas.mjs.
    schema: z.toJSONSchema(contentSchemas[name], { io: "input", unrepresentable: "any" }),
    updatedAt: doc?.updatedAt ?? null,
    updatedBy: doc?.updatedBy ?? null,
  });
});

admin.put("/content/:name", async (c) => {
  const name = c.req.param("name");
  if (!knownName(name)) return c.json({ ok: false, error: "not_found" }, 404);
  const body = (await c.req.json().catch(() => null)) as { data?: unknown; expectedUpdatedAt?: unknown } | null;
  if (!body || !("data" in body)) return c.json({ ok: false, error: "bad_request" }, 400);
  const expected = parseDate(body.expectedUpdatedAt);
  if (expected === undefined) return c.json({ ok: false, error: "bad_request" }, 400);

  const checked = validate(name, body.data);
  if (!checked.ok) return c.json({ ok: false, error: "invalid", errors: checked.errors }, 400);
  try {
    const doc = await c.get("store").putContent(name, checked.data, c.get("email"), expected);
    await purgePublicContent(c);
    rebuildInBackground(c);
    return c.json({ ok: true, updatedAt: doc.updatedAt, updatedBy: doc.updatedBy });
  } catch (error) {
    if (error instanceof ConflictError) return c.json({ ok: false, error: "conflict", message: error.message }, 409);
    throw error;
  }
});

admin.get("/content/:name/revisions", async (c) => {
  const name = c.req.param("name");
  if (!knownName(name)) return c.json({ ok: false, error: "not_found" }, 404);
  const { page, pageSize, skip } = pageParams((k) => c.req.query(k), 10, 50);
  const store = c.get("store");
  const [items, total] = await Promise.all([store.listRevisions(name, pageSize, skip), store.countRevisions(name)]);
  return c.json({ ok: true, items: items.map((r) => ({ updatedAt: r.updatedAt, updatedBy: r.updatedBy })), total, page, pageSize });
});

/** Restoring writes the old value as a NEW save, so the restore itself can be undone. */
admin.post("/content/:name/restore", async (c) => {
  const name = c.req.param("name");
  if (!knownName(name)) return c.json({ ok: false, error: "not_found" }, 404);
  const body = (await c.req.json().catch(() => null)) as { revisionUpdatedAt?: unknown; expectedUpdatedAt?: unknown } | null;
  const target = parseDate(body?.revisionUpdatedAt);
  const expected = parseDate(body?.expectedUpdatedAt);
  if (!target || expected === undefined) return c.json({ ok: false, error: "bad_request" }, 400);

  const store = c.get("store");
  const revision = await store.getRevision(name, target);
  if (!revision) return c.json({ ok: false, error: "not_found" }, 404);
  const checked = validate(name, revision.data);
  if (!checked.ok) return c.json({ ok: false, error: "invalid", errors: checked.errors }, 400);
  try {
    const doc = await store.putContent(name, checked.data, c.get("email"), expected);
    await purgePublicContent(c);
    rebuildInBackground(c);
    return c.json({ ok: true, updatedAt: doc.updatedAt });
  } catch (error) {
    if (error instanceof ConflictError) return c.json({ ok: false, error: "conflict", message: error.message }, 409);
    throw error;
  }
});

admin.get("/leads", async (c) => {
  const { page, pageSize, skip } = pageParams((k) => c.req.query(k), 20, 100);
  const wanted = c.req.query("status");
  if (wanted && wanted !== "all" && !LEAD_STATUSES.includes(wanted as Lead["status"])) return c.json({ ok: false, error: "bad_request" }, 400);
  const store = c.get("store");
  const [{ items, total }, byStatus] = await Promise.all([
    store.listLeadsPage({ status: wanted && wanted !== "all" ? (wanted as Lead["status"]) : undefined, skip, limit: pageSize }),
    store.countLeadsByStatus(),
  ]);
  const counts = { ...byStatus, all: byStatus.new + byStatus.contacted + byStatus.closed };
  // The IP hash is only for rate limiting; editors never need it.
  return c.json({ ok: true, items: items.map(({ ipHash: _ipHash, ...lead }) => lead), total, page, pageSize, counts });
});

admin.patch("/leads/:id", async (c) => {
  const body = (await c.req.json().catch(() => null)) as { status?: Lead["status"]; note?: string } | null;
  const hasStatus = body?.status !== undefined;
  const hasNote = body?.note !== undefined;
  if (!body || (!hasStatus && !hasNote)) return c.json({ ok: false, error: "bad_request" }, 400);
  if (hasStatus && !LEAD_STATUSES.includes(body.status!)) return c.json({ ok: false, error: "bad_request" }, 400);
  if (hasNote && (typeof body.note !== "string" || body.note.length > 500)) return c.json({ ok: false, error: "bad_request" }, 400);
  const store = c.get("store");
  const id = c.req.param("id");
  let found = true;
  if (hasStatus) found = (await store.updateLeadStatus(id, body.status!)) && found;
  if (hasNote && found) found = await store.updateLeadNote(id, body.note!.trim());
  return found ? c.json({ ok: true }) : c.json({ ok: false, error: "not_found" }, 404);
});

/** Starts a site build. Returns true when the build system accepted the request. */
async function triggerBuild(env: Env): Promise<boolean | null> {
  if (env.GITHUB_REPO && env.GITHUB_DISPATCH_TOKEN) {
    const workflow = encodeURIComponent(env.GITHUB_WORKFLOW || "deploy-site.yml");
    const response = await fetch(`https://api.github.com/repos/${env.GITHUB_REPO}/actions/workflows/${workflow}/dispatches`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.GITHUB_DISPATCH_TOKEN}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "aka-api",
      },
      body: JSON.stringify({ ref: env.GITHUB_REF || "main" }),
    }).catch(() => null);
    return response?.status === 204;
  }
  if (env.DEPLOY_HOOK_URL) return (await fetch(env.DEPLOY_HOOK_URL, { method: "POST" }).catch(() => null))?.ok === true;
  return null; // not configured
}

/**
 * Visitors see a save within seconds from the live content. Page titles, project pages and the sitemap are files, so a
 * save also starts a site build. GitHub runs one at a time and keeps only the newest one waiting, so several quick saves
 * cost at most two builds. A failure never affects the save: the hourly refresh job catches up.
 */
function rebuildInBackground(c: Context<{ Bindings: Env; Variables: Vars }>) {
  const build = triggerBuild(c.env).then((started) => {
    if (started === false) console.error("site rebuild was not started: check GITHUB_REPO and GITHUB_DISPATCH_TOKEN");
  });
  try {
    c.executionCtx.waitUntil(build);
  } catch {
    // No ExecutionContext (tests): the request is already on its way.
  }
}

/** Rebuilds the site by hand, at most once per cooldown (R11). */
admin.post("/publish", async (c) => {
  if (!(c.env.GITHUB_REPO && c.env.GITHUB_DISPATCH_TOKEN) && !c.env.DEPLOY_HOOK_URL) {
    return c.json({ ok: false, error: "publish_not_configured" }, 501);
  }
  const store = c.get("store");

  const last = await store.getContent("_publish");
  const lastAt = last ? new Date((last.data as { at: string }).at).getTime() : 0;
  const wait = lastAt + PUBLISH_COOLDOWN_MS - Date.now();
  if (wait > 0) return c.json({ ok: false, error: "cooldown", retryAfterSeconds: Math.ceil(wait / 1000) }, 429);

  // Record first: two editors pressing Publish together cannot both pass the optimistic lock.
  let marker;
  try {
    marker = await store.putContent("_publish", { at: new Date().toISOString(), by: c.get("email") }, c.get("email"), last?.updatedAt ?? null);
  } catch (error) {
    if (error instanceof ConflictError) return c.json({ ok: false, error: "cooldown", retryAfterSeconds: 300 }, 429);
    throw error;
  }
  if (!(await triggerBuild(c.env))) {
    // Nothing started, so do not make the editor wait out the cooldown before trying again.
    await store.putContent("_publish", { at: new Date(0).toISOString(), by: c.get("email") }, c.get("email"), marker.updatedAt).catch(() => {});
    return c.json({ ok: false, error: "build_not_started" }, 502);
  }
  return c.json({ ok: true, startedAt: new Date().toISOString() });
});

/** Where recent quote requests came from, for the overview (last 30 days by default, 1 to 365). */
admin.get("/leads/sources", async (c) => {
  const asked = Number(c.req.query("days") ?? 30);
  const days = Number.isInteger(asked) ? Math.min(365, Math.max(1, asked)) : 30;
  const items = await c.get("store").countLeadsByChannel(new Date(Date.now() - days * 86_400_000));
  return c.json({ ok: true, days, items });
});

admin.get("/publish", async (c) => {
  const last = await c.get("store").getContent("_publish");
  return c.json({ ok: true, last: last ? last.data : null });
});

admin.get("/backup", async (c) => c.json({ ok: true, last: await readBackupStatus(c.get("store")) }));

admin.post("/backup", async (c) => {
  const store = c.get("store");
  const last = await readBackupStatus(store);
  if (last && Date.now() - new Date(last.at).getTime() < 30_000) return c.json({ ok: false, error: "cooldown", retryAfterSeconds: 30 }, 429);
  const status = await runBackup(c.env, store, c.get("email"));
  return c.json({ ok: status.result === "ok", last: status }, status.result === "ok" ? 200 : status.result === "not_configured" ? 501 : 502);
});

/** Spreadsheet-safe cell: quotes doubled, and text that starts like a formula is defanged. */
const csvCell = (value: string) => {
  const risky = /^[=+\-@\t\r]/.test(value) && !/^[+-]?[\d\s().-]+$/.test(value);
  return `"${(risky ? `'${value}` : value).replace(/"/g, '""')}"`;
};

admin.get("/export/leads", async (c) => {
  const leads = await c.get("store").listLeads(5000);
  const head = ["Received", "Name", "Phone", "Service", "Interest", "Source page", "Found us via", "Campaign", "Status"];
  const rows = leads.map((l) => [l.createdAt.toISOString(), l.name, l.phone, l.service, l.interest, l.source, l.channel ?? "", l.campaign ?? "", l.status].map(csvCell).join(","));
  return new Response(`\uFEFF${[head.map(csvCell).join(","), ...rows].join("\r\n")}\r\n`, {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="quote-requests.csv"', "cache-control": "no-store" },
  });
});
