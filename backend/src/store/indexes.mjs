// Index definitions shared by the Worker (MongoStore) and scripts/seed.mjs, so they cannot drift.
export const LOGIN_FAILURE_TTL_SECONDS = 60 * 60; // failed sign-ins only matter for rate limiting
export const LEAD_TTL_SECONDS = 365 * 24 * 60 * 60; // delete leads after 12 months (personal data)

/** @param {import("mongodb").Db} db */
export async function ensureIndexes(db) {
  const leads = db.collection("leads");
  await leads.createIndex({ createdAt: 1 }, { expireAfterSeconds: LEAD_TTL_SECONDS });
  await leads.createIndex({ ipHash: 1, createdAt: -1 });
  await leads.createIndex({ phone: 1, createdAt: -1 });
  await leads.createIndex({ status: 1, createdAt: -1 }); // status tabs on the dashboard
  await db.collection("login_failures").createIndex({ at: 1 }, { expireAfterSeconds: LOGIN_FAILURE_TTL_SECONDS });
  await db.collection("login_failures").createIndex({ key: 1, at: -1 });
  await db.collection("media").createIndex({ createdAt: -1 });
  await db.collection("revisions").createIndex({ name: 1, savedAt: -1 });
}
