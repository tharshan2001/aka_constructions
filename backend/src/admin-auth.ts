import type { Env } from "./env";

type Jwk = JsonWebKey & { kid?: string };
let jwksCache: { at: number; keys: Jwk[]; domain: string } | null = null;

const b64 = (input: string) => {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(input.length / 4) * 4, "=");
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
};
const json = (input: string) => JSON.parse(new TextDecoder().decode(b64(input)));

async function signingKeys(domain: string): Promise<Jwk[]> {
  if (jwksCache && jwksCache.domain === domain && Date.now() - jwksCache.at < 10 * 60 * 1000) return jwksCache.keys;
  const response = await fetch(`https://${domain}/cdn-cgi/access/certs`);
  if (!response.ok) throw new Error("jwks_unavailable");
  const body = (await response.json()) as { keys: Jwk[] };
  jwksCache = { at: Date.now(), keys: body.keys, domain };
  return body.keys;
}

export function resetAuthCache() {
  jwksCache = null;
}

function readToken(request: Request): string | null {
  const header = request.headers.get("cf-access-jwt-assertion");
  if (header) return header;
  const cookie = request.headers.get("cookie") ?? "";
  const match = cookie.match(/(?:^|;\s*)CF_Authorization=([^;]+)/);
  return match ? match[1] : null;
}

/**
 * Returns the editor's email, or null when the request is not allowed.
 * Checks the Cloudflare Access JWT itself (signature, audience, expiry) and an email allowlist,
 * so a misconfigured Access policy cannot expose the admin API (docs/backend-plan.md R9).
 */
export async function authenticate(request: Request, env: Env): Promise<string | null> {
  const allow = (env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);

  // Local development only: never honoured against a real database.
  if (env.STORE === "memory" && env.ADMIN_DEV_EMAIL) return env.ADMIN_DEV_EMAIL;

  if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD || allow.length === 0) return null;
  const token = readToken(request);
  if (!token) return null;
  const [h, p, s] = token.split(".");
  if (!h || !p || !s) return null;

  try {
    const header = json(h) as { alg?: string; kid?: string };
    if (header.alg !== "RS256") return null;
    const key = (await signingKeys(env.ACCESS_TEAM_DOMAIN)).find((k) => k.kid === header.kid);
    if (!key) return null;
    const cryptoKey = await crypto.subtle.importKey("jwk", key, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", cryptoKey, b64(s), new TextEncoder().encode(`${h}.${p}`));
    if (!valid) return null;

    const claims = json(p) as { aud?: string[] | string; exp?: number; nbf?: number; iss?: string; email?: string };
    const now = Math.floor(Date.now() / 1000);
    if (!claims.exp || claims.exp < now) return null;
    if (claims.nbf && claims.nbf > now + 30) return null;
    if (claims.iss !== `https://${env.ACCESS_TEAM_DOMAIN}`) return null;
    const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (!aud.includes(env.ACCESS_AUD)) return null;
    const email = claims.email?.toLowerCase();
    return email && allow.includes(email) ? email : null;
  } catch {
    return null;
  }
}
