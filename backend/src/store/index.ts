import type { Env } from "../env";
import { MemoryStore } from "./memory";
import { MongoStore } from "./mongo";
import type { Store } from "./types";

export * from "./types";

let memorySingleton: MemoryStore | null = null;

export function resetMemoryStore() {
  memorySingleton = new MemoryStore();
  return memorySingleton;
}
export function getMemoryStore() {
  return (memorySingleton ??= new MemoryStore());
}

/** Real database unless STORE=memory is set explicitly (dev only). Never falls back silently. */
export function createStore(env: Env): Store {
  if (env.STORE === "memory") {
    memorySingleton ??= new MemoryStore();
    return memorySingleton;
  }
  if (!env.MONGODB_URI) throw new Error("MONGODB_URI is not configured");
  return new MongoStore(env.MONGODB_URI, env.MONGODB_DB || "aka");
}
