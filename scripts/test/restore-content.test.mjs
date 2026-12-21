import assert from "node:assert/strict";
import { test } from "node:test";
import { plan } from "../restore-content.mjs";

const stats = { items: [{ target: 5, label: "Homes", icon: "building" }] };
const snap = (over = {}) => ({
  version: 1,
  content: { stats: { data: stats, updatedAt: "2026-12-01T10:00:00.000Z", updatedBy: "ed@aka.test" } },
  revisions: { stats: [{ data: stats, updatedAt: "2026-11-01T10:00:00.000Z", updatedBy: "ed@aka.test" }] },
  ...over,
});

test("revives dates and carries revisions", () => {
  const r = plan(snap(), {});
  assert.equal(r.problems.length, 0);
  assert.ok(r.content[0].updatedAt instanceof Date);
  assert.equal(r.revisions.length, 1);
  assert.equal(r.content[0].replaces, null);
});
test("marks sections that already exist", () => {
  assert.ok(plan(snap(), { stats: { updatedAt: new Date() } }).content[0].replaces);
});
test("rejects invalid data instead of restoring it", () => {
  const r = plan(snap({ content: { stats: { data: { items: [] }, updatedAt: "2026-12-01T10:00:00Z", updatedBy: "x" } } }), {});
  assert.equal(r.content.length, 0);
  assert.match(r.problems[0], /stats/);
});
test("skips unknown sections", () => {
  const r = plan(snap({ content: { nope: { data: {}, updatedAt: "2026-12-01T10:00:00Z", updatedBy: "x" } } }), {});
  assert.equal(r.content.length, 0);
  assert.match(r.problems[0], /unknown/);
});
test("refuses files that are not backups", () => {
  assert.throws(() => plan({ hello: 1 }, {}), /not a backup/);
  assert.throws(() => plan(null, {}), /not a backup/);
});
test("drops invalid old revisions but keeps the section", () => {
  const r = plan(snap({ revisions: { stats: [{ data: { items: [] }, updatedAt: "2026-11-01T10:00:00Z", updatedBy: "x" }] } }), {});
  assert.equal(r.content.length, 1);
  assert.equal(r.revisions.length, 0);
});
