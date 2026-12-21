// Restores editor content from a backup file (backups/content.json) into MongoDB.
//   node scripts/restore-content.mjs [file]            dry run: shows what would change, writes nothing
//   node scripts/restore-content.mjs [file] --apply    does it
// Needs MONGODB_URI (a user that can write: NOT the read-only build user). MONGODB_DB defaults to "aka".
// Anything it overwrites is first kept as a revision, so a restore can itself be undone from the dashboard.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { contentSchemas } from "../shared/content-schemas.mjs";

const toDate = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error(`bad date "${value}"`);
  return date;
};

/**
 * Pure: checks a backup and works out what to write.
 * @param {any} snapshot parsed backups/content.json
 * @param {Record<string, {updatedAt: Date}>} existing what the database holds now, by name
 */
export function plan(snapshot, existing) {
  if (!snapshot || snapshot.version !== 1 || typeof snapshot.content !== "object") throw new Error("This is not a backup file this script understands (expected version 1).");
  const problems = [];
  const content = [];
  const revisions = [];
  for (const [name, row] of Object.entries(snapshot.content)) {
    const schema = contentSchemas[name];
    if (!schema) {
      problems.push(`${name}: unknown section, skipped`);
      continue;
    }
    const result = schema.safeParse(row.data);
    if (!result.success) {
      problems.push(`${name}: ${result.error.issues.map((i) => `${i.path.join(".") || "(root)"} ${i.message}`).join("; ")}`);
      continue;
    }
    content.push({ name, data: result.data, updatedAt: toDate(row.updatedAt), updatedBy: String(row.updatedBy ?? "restore"), replaces: existing[name] ?? null });
    for (const rev of snapshot.revisions?.[name] ?? []) {
      if (schema.safeParse(rev.data).success) revisions.push({ name, data: rev.data, updatedAt: toDate(rev.updatedAt), updatedBy: String(rev.updatedBy ?? "restore") });
    }
  }
  return { content, revisions, problems };
}

async function apply(uri, dbName, result) {
  const { MongoClient } = await import("mongodb");
  const client = new MongoClient(uri, { maxPoolSize: 1, serverSelectionTimeoutMS: 8000 });
  await client.connect();
  try {
    const db = client.db(dbName);
    const col = db.collection("content");
    const revs = db.collection("revisions");
    for (const doc of result.content) {
      const current = await col.findOne({ _id: doc.name });
      if (current) {
        await revs.insertOne({ name: doc.name, data: current.data, updatedAt: current.updatedAt, updatedBy: current.updatedBy, savedAt: new Date() });
      }
      // Newer than whatever is there, so editors holding the old copy open get a conflict instead of overwriting the restore.
      const updatedAt = new Date(Math.max(Date.now(), (current?.updatedAt?.getTime() ?? 0) + 1));
      await col.updateOne({ _id: doc.name }, { $set: { data: doc.data, updatedAt, updatedBy: `restore (was ${doc.updatedBy})` } }, { upsert: true });
    }
    for (const rev of result.revisions) {
      const exists = await revs.findOne({ name: rev.name, updatedAt: rev.updatedAt });
      if (!exists) await revs.insertOne({ ...rev, savedAt: new Date() });
    }
  } finally {
    await client.close();
  }
}

async function main() {
  const args = process.argv.slice(2);
  const doApply = args.includes("--apply");
  const file = args.find((a) => !a.startsWith("--")) ?? fileURLToPath(new URL("../backups/content.json", import.meta.url));
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB || "aka";
  if (!uri) {
    console.error("✗ Set MONGODB_URI (a user that can write to the database).");
    return 1;
  }
  let snapshot;
  try {
    snapshot = JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    console.error(`✗ Could not read ${file}: ${error.message}`);
    return 1;
  }

  const { MongoClient } = await import("mongodb");
  const probe = new MongoClient(uri, { maxPoolSize: 1, serverSelectionTimeoutMS: 8000 });
  const existing = {};
  try {
    await probe.connect();
    for (const row of await probe.db(dbName).collection("content").find({ _id: { $in: Object.keys(contentSchemas) } }).toArray()) existing[row._id] = { updatedAt: row.updatedAt };
  } catch (error) {
    console.error(`✗ Could not reach the database: ${error.message}`);
    return 1;
  } finally {
    await probe.close().catch(() => {});
  }

  let result;
  try {
    result = plan(snapshot, existing);
  } catch (error) {
    console.error(`✗ ${error.message}`);
    return 1;
  }
  for (const p of result.problems) console.error(`! ${p}`);
  for (const doc of result.content) {
    console.log(`${doc.replaces ? "replace" : "create "} ${doc.name}  (backup saved ${doc.updatedAt.toISOString()} by ${doc.updatedBy})`);
  }
  console.log(`${result.revisions.length} earlier version(s) will be added to history.`);
  if (result.problems.length) {
    console.error("✗ The backup has problems (above). Nothing was written.");
    return 1;
  }
  if (!doApply) {
    console.log("\nDry run: nothing was written. Add --apply to restore.");
    return 0;
  }
  await apply(uri, dbName, result);
  console.log("\n✓ Restored. Press Publish in the dashboard to rebuild the website from it.");
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exit(await main());
