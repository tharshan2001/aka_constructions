import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { fetchFromApi, plan, run, serialize } from "../pull-content.mjs";
import { contentSchemas } from "../../shared/content-schemas.mjs";
import { repairSettings } from "../../shared/repair-settings.mjs";

const stats = { items: [{ target: 5, label: "Homes", icon: "building" }] };
const quiet = () => {
  const lines = { log: [], warn: [], error: [] };
  return { lines, log: { log: (m) => lines.log.push(m), warn: (m) => lines.warn.push(m), error: (m) => lines.error.push(m) } };
};
const harness = (over = {}) => {
  const out = quiet();
  const written = {};
  return { out, written, opts: { env: { CONTENT_MONGODB_URI: "mongodb://x" }, read: () => null, write: (n, t) => (written[n] = t), writeVersion: (t) => (written.version = t), log: out.log, ...over } };
};

test("plan writes edited sections and leaves the rest alone", () => {
  const result = plan({ stats }, () => null);
  assert.deepEqual(result.writes.map((w) => w.name), ["stats"]);
  assert.equal(result.fromSeed.length, 6);
  assert.equal(result.writes[0].text, serialize(stats));
});

test("plan reports unchanged content so a build makes no diff", () => {
  const result = plan({ stats }, () => serialize(stats));
  assert.deepEqual(result.unchanged, ["stats"]);
  assert.equal(result.writes.length, 0);
});

test("plan rejects invalid database content", () => {
  const result = plan({ stats: { items: [{ target: -1, label: "", icon: "x" }] } }, () => null);
  assert.equal(result.errors[0].name, "stats");
  assert.equal(result.writes.length, 0);
});

test("plan strips unknown fields through the schema", () => {
  const dirty = { items: [{ ...stats.items[0], injected: "<script>" }] };
  assert.equal(JSON.parse(plan({ stats: dirty }, () => null).writes[0].text).items[0].injected, undefined);
});

test("no connection string: skips and succeeds", async () => {
  const { opts, out } = harness({ env: {} });
  assert.equal(await run(opts), 0);
  assert.match(out.lines.log[0], /committed/);
});

test("no connection string but required: fails", async () => {
  const { opts } = harness({ env: { CONTENT_REQUIRE_DB: "true" } });
  assert.equal(await run(opts), 1);
});

test("database down: falls back to committed content", async () => {
  const { opts, out, written } = harness({ fetchDocs: async () => { throw new Error("timeout"); } });
  assert.equal(await run(opts), 0);
  assert.match(out.lines.warn[0], /unreachable/);
  assert.deepEqual(written, {});
});

test("database down but required: fails the build", async () => {
  const { opts } = harness({ env: { CONTENT_MONGODB_URI: "x", CONTENT_REQUIRE_DB: "true" }, fetchDocs: async () => { throw new Error("timeout"); } });
  assert.equal(await run(opts), 1);
});

test("invalid database content fails the build and writes nothing", async () => {
  const { opts, written } = harness({ fetchDocs: async () => ({ stats, services: { items: [] } }) });
  assert.equal(await run(opts), 1);
  assert.deepEqual(written, {});
});

test("writes edited sections", async () => {
  const { opts, written } = harness({ fetchDocs: async () => ({ stats }) });
  assert.equal(await run(opts), 0);
  assert.equal(written.stats, serialize(stats));
});

const API = { CONTENT_API_URL: "https://api.test", CONTENT_REQUIRE_DB: "true" };

test("reads the public API when there is no database address, and records the version", async () => {
  const { opts, written } = harness({ env: API, fetchApi: async () => ({ docs: { stats }, updatedAt: "2026-12-25T00:00:00.000Z" }) });
  assert.equal(await run(opts), 0);
  assert.equal(written.stats, serialize(stats));
  assert.equal(JSON.parse(written.version).updatedAt, "2026-12-25T00:00:00.000Z");
});

test("API down but required: fails the build and writes nothing", async () => {
  const { opts, written } = harness({ env: API, fetchApi: async () => { throw new Error("503"); } });
  assert.equal(await run(opts), 1);
  assert.deepEqual(written, {});
});

test("fetchFromApi retries, then gives up", async () => {
  let calls = 0;
  const flaky = async () => {
    calls += 1;
    return calls < 3 ? Response.json({ ok: false }, { status: 503 }) : Response.json({ ok: true, updatedAt: null, content: { stats } });
  };
  assert.deepEqual((await fetchFromApi("https://api.test/", { get: flaky, pauseMs: 0 })).docs, { stats });
  await assert.rejects(fetchFromApi("https://api.test", { get: async () => Response.json({ ok: false }, { status: 503 }), pauseMs: 0 }));
});

const committed = JSON.parse(readFileSync(new URL("../../content/settings.json", import.meta.url), "utf8"));

test("template leftovers never replace the committed settings", () => {
  const saved = structuredClone(committed);
  saved.seo.title = "AKA Construction Works | Engineering Future";
  saved.company.email = saved.forms.notifyEmail = "info@buildcraft.com";
  saved.forms.endpoint = "";
  saved.footer.social.facebook = "https://meet.google.com/abc";
  const fixed = repairSettings(saved, committed);
  assert.equal(fixed.seo.title, committed.seo.title);
  assert.equal(fixed.company.email, committed.company.email);
  assert.equal(fixed.forms.endpoint, committed.forms.endpoint);
  assert.equal(fixed.footer.social.facebook, "");
});

test("real edits are kept as saved", () => {
  const saved = structuredClone(committed);
  saved.seo.title = "House Builders in Colombo";
  saved.company.email = "hello@akaconst.com";
  saved.footer.social.facebook = "https://www.facebook.com/aka";
  saved.footer.social.instagram = "";
  const fixed = repairSettings(saved, committed);
  assert.equal(fixed.seo.title, "House Builders in Colombo");
  assert.equal(fixed.company.email, "hello@akaconst.com");
  assert.deepEqual(fixed.footer.social, saved.footer.social);
});

test("tracking IDs: off by default, and only plain IDs are accepted", () => {
  const { tracking: _removed, ...old } = committed;
  assert.deepEqual(contentSchemas.settings.parse(old).tracking, { clarityId: "", metaPixelId: "" });
  const ok = (tracking) => contentSchemas.settings.safeParse({ ...committed, tracking }).success;
  assert.ok(ok({ clarityId: " abc123xyz0 ", metaPixelId: "123456789012345" }));
  assert.ok(!ok({ clarityId: '"></script><script>', metaPixelId: "" }));
  assert.ok(!ok({ clarityId: "", metaPixelId: "fbq('init')" }));
});
