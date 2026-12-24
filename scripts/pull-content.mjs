// Build bridge: copies the content editors saved in the dashboard into content/*.json before every build.
// The committed JSON is the fallback, so a database outage can never stop a deploy (unless you ask it to).
//
//   CONTENT_API_URL       address of the API Worker; reads its public /api/content. Needs no secret.
//   CONTENT_MONGODB_URI   optional READ-ONLY connection string (user "site_build"), used instead of the API.
//                         Neither set = skip, use committed JSON.
//   MONGODB_DB            database name (default "aka")
//   CONTENT_REQUIRE_DB    "true" = fail the build if the saved content cannot be read (set this for production deploys)
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { contentSchemas } from "../shared/content-schemas.mjs";
import { repairSettings } from "../shared/repair-settings.mjs";

const contentFile = (name) => fileURLToPath(new URL(`../content/${name}.json`, import.meta.url));

/** Published with the site, so the refresh job can tell whether the live site has the latest saved content. */
const versionFile = fileURLToPath(new URL("../public/content-version.json", import.meta.url));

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
    const current = readCurrent(name);
    const data = name === "settings" && current ? repairSettings(result.data, JSON.parse(current)) : result.data;
    const text = serialize(data);
    if (current === text) unchanged.push(name);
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

/** The same public answer the website uses. A query string of its own skips Cloudflare's stored copy. */
export async function fetchFromApi(base, { get = fetch, attempts = 3, pauseMs = 3000 } = {}) {
  const address = `${base.replace(/\/$/, "")}/api/content?build=${Date.now()}`;
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await get(address, { signal: AbortSignal.timeout(15000) });
      const body = await response.json();
      if (!response.ok || !body.ok || !body.content) throw new Error(`the API answered ${response.status}`);
      return { docs: body.content, updatedAt: body.updatedAt ?? null };
    } catch (error) {
      if (attempt >= attempts) throw error;
      await new Promise((resolve) => setTimeout(resolve, pauseMs));
    }
  }
}

/** Returns the process exit code. Dependencies are injectable so the behaviour can be tested without a database. */
export async function run({
  env = process.env,
  fetchDocs = fetchFromMongo,
  fetchApi = fetchFromApi,
  read = (name) => (existsSync(contentFile(name)) ? readFileSync(contentFile(name), "utf8") : null),
  write = (name, text) => writeFileSync(contentFile(name), text),
  writeVersion = (text) => writeFileSync(versionFile, text),
  log = console,
} = {}) {
  const strict = env.CONTENT_REQUIRE_DB === "true";
  const uri = env.CONTENT_MONGODB_URI;
  const api = env.CONTENT_API_URL;
  if (!uri && !api) {
    if (strict) {
      log.error("✗ CONTENT_REQUIRE_DB is set but neither CONTENT_API_URL nor CONTENT_MONGODB_URI is");
      return 1;
    }
    log.log("• content: no CONTENT_API_URL or CONTENT_MONGODB_URI, using the committed content/*.json");
    return 0;
  }

  let docs;
  let updatedAt = null;
  try {
    if (uri) docs = await fetchDocs(uri, env.MONGODB_DB || "aka");
    else ({ docs, updatedAt } = await fetchApi(api));
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    if (strict) {
      log.error(`✗ content: could not read the saved content (${reason})`);
      return 1;
    }
    log.warn(`! content: saved content unreachable (${reason}). Building from the committed content/*.json instead.`);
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
  if (updatedAt) writeVersion(serialize({ updatedAt }));
  log.log(
    `✓ content: ${result.writes.length} updated from the dashboard` +
      (result.writes.length ? ` (${result.writes.map((w) => w.name).join(", ")})` : "") +
      `, ${result.unchanged.length} already current, ${result.fromSeed.length} not edited yet`,
  );
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  process.exit(await run());
}
