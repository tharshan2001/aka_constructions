// Loads content/*.json into MongoDB (collection "content"), and creates indexes.
//   MONGODB_URI=... node scripts/seed.mjs            # only inserts what is missing
//   MONGODB_URI=... node scripts/seed.mjs --force    # overwrites with the files (keeps a revision)
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { MongoClient } from "mongodb";
import { contentSchemas } from "../../shared/content-schemas.mjs";
import { ensureIndexes } from "../src/store/indexes.mjs";

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("Set MONGODB_URI first (use an admin-capable user for seeding, not the runtime user).");
  process.exit(1);
}
const force = process.argv.includes("--force");
const read = (name) =>
  JSON.parse(readFileSync(fileURLToPath(new URL(`../../content/${name}.json`, import.meta.url)), "utf8"));

const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
try {
  await client.connect();
  const db = client.db(process.env.MONGODB_DB || "aka");
  await ensureIndexes(db);
  const content = db.collection("content");
  const revisions = db.collection("revisions");
  for (const [name, schema] of Object.entries(contentSchemas)) {
    const data = schema.parse(read(name)); // refuse to seed invalid content
    const existing = await content.findOne({ _id: name });
    if (existing && !force) {
      console.log(`= ${name}: already in database (use --force to overwrite)`);
      continue;
    }
    if (existing) {
      await revisions.insertOne({ name, data: existing.data, updatedAt: existing.updatedAt, updatedBy: existing.updatedBy, savedAt: new Date() });
    }
    await content.replaceOne({ _id: name }, { _id: name, data, updatedAt: new Date(), updatedBy: "seed" }, { upsert: true });
    console.log(`+ ${name}: ${existing ? "overwritten" : "inserted"}`);
  }
} finally {
  await client.close();
}
