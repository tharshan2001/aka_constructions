import assert from "node:assert/strict";
import { test } from "node:test";
import { plan, run, serialize } from "../pull-content.mjs";

const stats = { items: [{ target: 5, label: "Homes", icon: "building" }] };
const quiet = () => {
  const lines = { log: [], warn: [], error: [] };
  return { lines, log: { log: (m) => lines.log.push(m), warn: (m) => lines.warn.push(m), error: (m) => lines.error.push(m) } };
};
const harness = (over = {}) => {
  const out = quiet();
  const written = {};
  return { out, written, opts: { env: { CONTENT_MONGODB_URI: "mongodb://x" }, read: () => null, write: (n, t) => (written[n] = t), log: out.log, ...over } };
};

test("plan writes edited sections and leaves the rest alone", () => {
  const result = plan({ stats }, () => null);
  assert.deepEqual(result.writes.map((w) => w.name), ["stats"]);
  assert.equal(result.fromSeed.length, 5);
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
