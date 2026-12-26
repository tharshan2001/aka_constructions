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
import { authenticate, changePassword, checkPassword, createSession, hashResetToken, isEditor, newResetToken } from "./admin-auth";
import { readBackupStatus, runBackup } from "./backup";
import { media } from "./media";
import { pageParams } from "./paging";
import { sendPasswordChanged, sendResetLink } from "./password-email";
import { purgePublicContent } from "./public-content";
import type { Env } from "./env";
import { allowedOrigin, clientNetwork, hashIp } from "./spam";
import { ConflictError, LEAD_STATUSES, createStore, type Lead, type LeadPatch, type LeadStatus, type Store } from "./store";

type Vars = { email: string; store: Store };

/** Committed JSON is the seed and the offline fallback: used until an editor saves a name for the first time. */
const SEED: Record<string, unknown> = { projects, services, testimonials, stats, process: process_, faq, settings };
const NAMES = Object.keys(contentSchemas);
const PUBLISH_COOLDOWN_MS = 5 * 60 * 1000;

export const admin = new Hono<{ Bindings: Env; Variables: Vars }>();

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_PER_IP = 8;
const LOGIN_MAX_PER_EMAIL = 20;

const RESET_WINDOW_MS = 60 * 60 * 1000;
const RESET_MAX_PER_IP = 6;
const RESET_MAX_PER_EMAIL = 3;
const RESET_LINK_MS = 30 * 60 * 1000;
const PASSWORD_MIN = 12;
const TOO_MANY = { ok: false, error: "rate_limited", message: "Too many attempts. Wait 15 minutes and try again.", retryAfterSeconds: LOGIN_WINDOW_MS / 1000 };

/** Work that carries on after the answer is sent (Workers), or finishes first when there is no ExecutionContext (tests). */
async function defer(c: Context, work: Promise<unknown>) {
  try {
    c.executionCtx.waitUntil(work);
  } catch {
    await work;
  }
}

/** The new password from a request, or the reason it cannot be used. */
function newPassword(value: unknown): { password: string } | { problem: string } {
  const password = typeof value === "string" ? value : "";
  if (password.length < PASSWORD_MIN) return { problem: `Use at least ${PASSWORD_MIN} characters. Three or four random words work well.` };
  if (password.length > 200) return { problem: "That password is too long. Use 200 characters or fewer." };
  return { password };
}

// Signing in and resetting a forgotten password are the only /api/admin routes that do not need a session, so they are registered before the check below.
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
    const ipKey = `ip:${await hashIp(clientNetwork(c), salt)}`;
    const emailKey = `email:${await hashIp(email, salt)}`;
    const since = new Date(Date.now() - LOGIN_WINDOW_MS);
    if ((await store.countLoginFailures(ipKey, since)) >= LOGIN_MAX_PER_IP || (await store.countLoginFailures(emailKey, since)) >= LOGIN_MAX_PER_EMAIL) {
      return c.json(TOO_MANY, 429);
    }

    const editor = await checkPassword(c.env, store, email, password);
    const session = editor ? await createSession(c.env, store, editor) : null;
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

// "Forgot password": emails a link. The answer is the same whether or not the email is an editor's, and the lookup and
// sending happen after it, so neither the text nor the timing gives an editor's address away.
admin.post("/password/forgot", async (c) => {
  const origin = c.req.header("origin");
  if (!origin || !allowedOrigin(origin, c.env)) return c.json({ ok: false, error: "forbidden" }, 403);
  const body = (await c.req.json().catch(() => null)) as { email?: unknown } | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email || email.length > 200) return c.json({ ok: false, error: "invalid", message: "Enter your email address." }, 400);

  const salt = c.env.IP_SALT ?? (c.env.STORE === "memory" ? "dev-salt" : "");
  if (!salt || !c.env.EMAIL || !c.env.EMAIL_FROM || !c.env.ADMIN_URL) {
    return c.json({ ok: false, error: "unavailable", message: "Reset emails are not set up yet. Ask the site owner to set a new password for you." }, 503);
  }

  const store = createStore(c.env);
  let work: Promise<unknown> = Promise.resolve();
  try {
    const now = new Date();
    const since = new Date(now.getTime() - RESET_WINDOW_MS);
    const ipKey = `reset-ip:${await hashIp(clientNetwork(c), salt)}`;
    if ((await store.countLoginFailures(ipKey, since)) >= RESET_MAX_PER_IP) {
      return c.json({ ok: false, error: "rate_limited", message: "Too many requests. Wait an hour and try again.", retryAfterSeconds: RESET_WINDOW_MS / 1000 }, 429);
    }
    await store.recordLoginFailure(ipKey, now);

    work = (async () => {
      const emailKey = `reset-email:${await hashIp(email, salt)}`;
      if (!isEditor(c.env, email)) return;
      // Counted over a link's lifetime: when this limit is reached, the editor's inbox still holds a link that works.
      if ((await store.countLoginFailures(emailKey, new Date(now.getTime() - RESET_LINK_MS))) >= RESET_MAX_PER_EMAIL) return;
      await store.recordLoginFailure(emailKey, now);
      const token = newResetToken();
      await store.addResetToken(await hashResetToken(token), email, new Date(now.getTime() + RESET_LINK_MS));
      await sendResetLink(c.env, email, token);
    })().catch((error) => console.error("reset email failed", error instanceof Error ? error.message : error));
    return c.json({ ok: true });
  } finally {
    await defer(c, work.then(() => store.close()));
  }
});

// Sets a new password with the token from the emailed link. The link works once.
admin.post("/password/reset", async (c) => {
  const origin = c.req.header("origin");
  if (!origin || !allowedOrigin(origin, c.env)) return c.json({ ok: false, error: "forbidden" }, 403);
  const body = (await c.req.json().catch(() => null)) as { token?: unknown; password?: unknown } | null;
  const token = typeof body?.token === "string" ? body.token : "";
  // Check the password first, so a password that is too short does not use up the link.
  const next = newPassword(body?.password);
  if ("problem" in next) return c.json({ ok: false, error: "weak_password", message: next.problem }, 400);

  const salt = c.env.IP_SALT ?? (c.env.STORE === "memory" ? "dev-salt" : "");
  if (!salt) return c.json({ ok: false, error: "unavailable" }, 503);
  const store = createStore(c.env);
  let work: Promise<unknown> = Promise.resolve();
  try {
    const now = new Date();
    const ipKey = `reset-try:${await hashIp(clientNetwork(c), salt)}`;
    if ((await store.countLoginFailures(ipKey, new Date(now.getTime() - LOGIN_WINDOW_MS))) >= LOGIN_MAX_PER_IP) return c.json(TOO_MANY, 429);

    const email = token && token.length <= 200 ? await store.takeResetToken(await hashResetToken(token), now) : null;
    if (!email || !(await changePassword(c.env, store, email, next.password))) {
      await store.recordLoginFailure(ipKey, now);
      return c.json({ ok: false, error: "bad_link", message: "This link has expired or was already used. Ask for a new one." }, 400);
    }
    work = sendPasswordChanged(c.env, email);
    // Signs the editor in here, not through /login: someone guessing passwords can use up that limit for their address,
    // and this must still let them in.
    const session = await createSession(c.env, store, email);
    return c.json({ ok: true, email, token: session?.token ?? null, expiresAt: session?.expiresAt ?? null });
  } finally {
    await defer(c, work.then(() => store.close()));
  }
});

admin.use("*", async (c, next) => {
  // Changes must come from our own site. The session token is not a cookie, but this also keeps stray tools out.
  if (c.req.method !== "GET" && c.req.method !== "OPTIONS") {
    const origin = c.req.header("origin");
    if (!origin || !allowedOrigin(origin, c.env)) return c.json({ ok: false, error: "forbidden" }, 403);
  }
  let store: Store | null = null;
  const open = () => (store ??= createStore(c.env));
  try {
    const email = await authenticate(c.req.raw, c.env, open);
    if (!email) return c.json({ ok: false, error: "unauthorized" }, 401);
    c.set("email", email);
    c.set("store", open());
    await next();
  } finally {
    // Read through a function: TypeScript cannot see that open() may have set it.
    const opened = ((): Store | null => store)();
    if (opened) await defer(c, opened.close());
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

// Change password while signed in. Other devices are signed out; this one gets a fresh session.
admin.post("/password", async (c) => {
  const store = c.get("store");
  const email = c.get("email");
  const body = (await c.req.json().catch(() => null)) as { current?: unknown; password?: unknown } | null;
  const current = typeof body?.current === "string" ? body.current.slice(0, 200) : "";
  const next = newPassword(body?.password);
  if ("problem" in next) return c.json({ ok: false, error: "weak_password", message: next.problem }, 400);

  const now = new Date();
  const salt = c.env.IP_SALT ?? (c.env.STORE === "memory" ? "dev-salt" : "");
  if (!salt) return c.json({ ok: false, error: "unavailable" }, 503);
  const key = `change:${await hashIp(email, salt)}`;
  if ((await store.countLoginFailures(key, new Date(now.getTime() - LOGIN_WINDOW_MS))) >= LOGIN_MAX_PER_IP) return c.json(TOO_MANY, 429);
  if (!(await checkPassword(c.env, store, email, current))) {
    await store.recordLoginFailure(key, now);
    // Not a 401: that would tell the dashboard the session itself has ended.
    return c.json({ ok: false, error: "wrong_password", message: "Your current password is not right." }, 400);
  }
  if (!(await changePassword(c.env, store, email, next.password))) return c.json({ ok: false, error: "unauthorized" }, 401);
  const session = await createSession(c.env, store, email);
  if (!session) return c.json({ ok: false, error: "unavailable" }, 503);
  await defer(c, sendPasswordChanged(c.env, email));
  return c.json({ ok: true, token: session.token, expiresAt: session.expiresAt });
});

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

const isLeadStatus = (value: unknown): value is LeadStatus => LEAD_STATUSES.includes(value as LeadStatus);
/** The IP hash is only for rate limiting; editors never need it. */
const forEditors = ({ ipHash: _ipHash, ...lead }: Lead) => lead;
/** A real calendar day written as YYYY-MM-DD. */
const isDay = (value: unknown): value is string =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).toJSON()?.slice(0, 10) === value;
const LEAD_NOTE_MAX = 500;

/** Who to call on a day. The dashboard sends its own date, because "today" depends on where the editor is. */
admin.get("/leads/today", async (c) => {
  const day = c.req.query("day");
  if (!isDay(day)) return c.json({ ok: false, error: "bad_request" }, 400);
  const { items, total } = await c.get("store").listLeadsToCall(day, 20);
  return c.json({ ok: true, items: items.map(forEditors), total });
});

admin.get("/leads", async (c) => {
  const { page, pageSize, skip } = pageParams((k) => c.req.query(k), 20, 100);
  const wanted = c.req.query("status");
  const search = (c.req.query("q") ?? "").trim().slice(0, 80);
  if (wanted && wanted !== "all" && !isLeadStatus(wanted)) return c.json({ ok: false, error: "bad_request" }, 400);
  const store = c.get("store");
  const [{ items, total }, byStatus] = await Promise.all([
    store.listLeadsPage({ status: wanted && isLeadStatus(wanted) ? wanted : undefined, search, skip, limit: pageSize }),
    store.countLeadsByStatus(),
  ]);
  const counts = { ...byStatus, all: Object.values(byStatus).reduce((sum, n) => sum + n, 0) };
  return c.json({ ok: true, items: items.map(forEditors), total, page, pageSize, counts });
});

admin.patch("/leads/:id", async (c) => {
  const body = (await c.req.json().catch(() => null)) as { status?: unknown; note?: unknown; remindOn?: unknown } | null;
  const bad = () => c.json({ ok: false, error: "bad_request" }, 400);
  const patch: LeadPatch = {};
  if (body?.status !== undefined) {
    if (!isLeadStatus(body.status)) return bad();
    patch.status = body.status;
  }
  if (body?.note !== undefined) {
    if (typeof body.note !== "string" || body.note.length > LEAD_NOTE_MAX) return bad();
    patch.note = body.note.trim();
  }
  if (body?.remindOn !== undefined) {
    if (body.remindOn !== null && !isDay(body.remindOn)) return bad();
    patch.remindOn = body.remindOn;
  }
  if (Object.keys(patch).length === 0) return bad();
  return (await c.get("store").updateLead(c.req.param("id"), patch)) ? c.json({ ok: true }) : c.json({ ok: false, error: "not_found" }, 404);
});

admin.post("/leads/:id/notes", async (c) => {
  const body = (await c.req.json().catch(() => null)) as { text?: unknown } | null;
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text || text.length > LEAD_NOTE_MAX) return c.json({ ok: false, error: "bad_request" }, 400);
  const note = { at: new Date(), by: c.get("email"), text };
  return (await c.get("store").addLeadNote(c.req.param("id"), note)) ? c.json({ ok: true, note }) : c.json({ ok: false, error: "not_found" }, 404);
});

admin.delete("/leads/:id/notes/:at", async (c) => {
  const at = parseDate(c.req.param("at"));
  if (!at) return c.json({ ok: false, error: "bad_request" }, 400);
  return (await c.get("store").removeLeadNote(c.req.param("id"), at)) ? c.json({ ok: true }) : c.json({ ok: false, error: "not_found" }, 404);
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

admin.get("/leads/:id", async (c) => {
  const lead = await c.get("store").getLead(c.req.param("id"));
  return lead ? c.json({ ok: true, lead: forEditors(lead) }) : c.json({ ok: false, error: "not_found" }, 404);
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
  const head = ["Received", "Name", "Phone", "Service", "Interest", "Source page", "Found us via", "Campaign", "Status", "Call again on", "Notes"];
  const rows = leads.map((l) => [l.createdAt.toISOString(), l.name, l.phone, l.service, l.interest, l.source, l.channel ?? "", l.campaign ?? "", l.status, l.remindOn ?? "", [...(l.notes ?? []).map((n) => `${n.at.toISOString().slice(0, 10)}: ${n.text}`), l.note ?? ""].filter(Boolean).join(" | ")].map(csvCell).join(","));
  return new Response(`\uFEFF${[head.map(csvCell).join(","), ...rows].join("\r\n")}\r\n`, {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="quote-requests.csv"', "cache-control": "no-store" },
  });
});
