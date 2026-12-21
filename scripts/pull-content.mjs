// Build bridge: copies the content editors saved in MongoDB into content/*.json before every build.
// The committed JSON is the fallback, so a database outage can never stop a deploy (unless you ask it to).
//
//   CONTENT_MONGODB_URI   READ-ONLY connection string (user "site_build"). Unset = skip, use committed JSON.
//   MONGODB_DB            database name (default "aka")
//   CONTENT_REQUIRE_DB    "true" = fail the build if the database cannot be read (set this for production deploys)
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { contentSchemas } from "../shared/content-schemas.mjs";

const contentFile = (name) => fileURLToPath(new URL(`../content/${name}.json`, import.meta.url));

/** Same layout as the committed files (2 spaces, trailing newline), so unchanged content makes no diff. */
export const serialize = (data) => `${JSON.stringify(data, null, 2)}\n`;

/**
 * Decides what to write. Pure: no database, no disk.
 * @param {Record<string, unknown>} docs   what the database holds, by content name
 * @param {(name: string) => string | null} readCurrent  current file text, or null
 * @returns {{ writes: {name: string, text: string}[], unchanged: string[], fromSeed: string[], errors: {name: string, issues: string[]}[] }}
 */
export function plan(docs, readCurrent) {
  const writes = [];
  const unchanged = [];
  const fromSeed = [];
  const errors = [];
  for (const [name, schema] of Object.entries(contentSchemas)) {
    if (!(name in docs)) {
      fromSeed.push(name);
      continue;
    }
    const result = schema.safeParse(docs[name]);
    if (!result.success) {
      errors.push({ name, issues: result.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`) });
      continue;
    }
    const text = serialize(result.data);
    if (readCurrent(name) === text) unchanged.push(name);
    else writes.push({ name, text });
  }
  return { writes, unchanged, fromSeed, errors };
}

async function fetchFromMongo(uri, dbName) {
  const { MongoClient } = await import("mongodb");
  const client = new MongoClient(uri, { maxPoolSize: 1, serverSelectionTimeoutMS: 8000, connectTimeoutMS: 8000, socketTimeoutMS: 15000 });
  try {
    await client.connect();
    const rows = await client.db(dbName).collection("content").find({ _id: { $in: Object.keys(contentSchemas) } }).toArray();
    return Object.fromEntries(rows.map((row) => [row._id, row.data]));
  } finally {
    await client.close().catch(() => {});
  }
}

/** Returns the process exit code. Dependencies are injectable so the behaviour can be tested without a database. */
export async function run({
  env = process.env,
  fetchDocs = fetchFromMongo,
  read = (name) => (existsSync(contentFile(name)) ? readFileSync(contentFile(name), "utf8") : null),
  write = (name, text) => writeFileSync(contentFile(name), text),
  log = console,
} = {}) {
  const strict = env.CONTENT_REQUIRE_DB === "true";
  const uri = env.CONTENT_MONGODB_URI;
  if (!uri) {
    if (strict) {
      log.error("✗ CONTENT_REQUIRE_DB is set but CONTENT_MONGODB_URI is missing");
      return 1;
    }
    log.log("• content: no CONTENT_MONGODB_URI, using the committed content/*.json");
    return 0;
  }

  let docs;
  try {
    docs = await fetchDocs(uri, env.MONGODB_DB || "aka");
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    if (strict) {
      log.error(`✗ content: could not read the database (${reason})`);
      return 1;
    }
    log.warn(`! content: database unreachable (${reason}). Building from the committed content/*.json instead.`);
    return 0;
  }

  const result = plan(docs, read);
  if (result.errors.length) {
    // A failed build leaves the current live site untouched, which is the safe outcome.
    for (const { name, issues } of result.errors) {
      log.error(`\n✗ database content "${name}" is invalid and was NOT used`);
      for (const issue of issues) log.error(`  ${issue}`);
    }
    return 1;
  }
  for (const { name, text } of result.writes) write(name, text);
  log.log(
    `✓ content: ${result.writes.length} updated from the database` +
      (result.writes.length ? ` (${result.writes.map((w) => w.name).join(", ")})` : "") +
      `, ${result.unchanged.length} already current, ${result.fromSeed.length} not edited yet`,
  );
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  process.exit(await run());
}
