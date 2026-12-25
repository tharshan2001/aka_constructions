import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/index";
import { makeUserEntry } from "../src/admin-auth";
import { getMemoryStore, resetMemoryStore } from "../src/store";

const ORIGIN = "https://site.test";
const OLD = "correct horse battery";
const NEW = "a brand new passphrase";
type Mail = { to: string; subject: string; text: string; from: { email: string } };

let users: string;
let env: Record<string, unknown>;
let sent: Mail[];

const post = async (path: string, body: unknown, { token, ip = "203.0.113.1", origin = ORIGIN }: { token?: string; ip?: string; origin?: string } = {}) => {
  const res = await app.request(
    `/api/admin${path}`,
    { method: "POST", headers: { origin, "content-type": "application/json", "cf-connecting-ip": ip, ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) },
    env,
  );
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { status: res.status, body: (await res.json()) as any };
};
const login = (password: string, email = "ed@aka.test") => post("/login", { email, password });
const me = async (token: string) => (await app.request("/api/admin/me", { headers: { authorization: `Bearer ${token}` } }, env)).status;
const linkToken = (mail: Mail) => /https:\/\/site\.test\/manage\/#\/reset\/([\w-]{43})/.exec(mail.text)![1];
const askForLink = async (email = "ed@aka.test") => {
  await post("/password/forgot", { email });
  return linkToken(sent.at(-1)!);
};

beforeAll(async () => {
  users = `${await makeUserEntry("ed@aka.test", OLD)},${await makeUserEntry("amy@aka.test", OLD)}`;
});
beforeEach(() => {
  resetMemoryStore();
  sent = [];
  env = {
    STORE: "memory", ALLOWED_ORIGINS: ORIGIN, IP_SALT: "s", ADMIN_USERS: users, ADMIN_SESSION_SECRET: "a-test-secret-that-is-at-least-32-characters-long",
    ADMIN_URL: "https://site.test/manage/", EMAIL_FROM: "dashboard@site.test", EMAIL: { send: async (mail: Mail) => void sent.push(mail) },
  };
});

describe("forgotten password", () => {
  it("emails a link that sets a new password, once, and signs out old sessions", async () => {
    const before = (await login(OLD)).body.token;
    const token = await askForLink("ED@aka.test ");
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: "ed@aka.test", from: { email: "dashboard@site.test" } });

    expect((await post("/password/reset", { token, password: NEW })).status).toBe(200);
    expect((await login(OLD)).status).toBe(401);
    expect(await me((await login(NEW)).body.token)).toBe(200);
    expect(await me(before)).toBe(401);
    expect(sent[1].subject).toContain("was changed");

    expect((await post("/password/reset", { token, password: "yet another passphrase" })).body.error).toBe("bad_link");
    expect((await login(OLD, "amy@aka.test")).status).toBe(200); // nobody else is affected
  });
  it("answers the same for an unknown email, and sends nothing", async () => {
    const known = await post("/password/forgot", { email: "ed@aka.test" });
    const unknown = await post("/password/forgot", { email: "nobody@aka.test" });
    expect(unknown).toEqual(known);
    expect(sent.map((m) => m.to)).toEqual(["ed@aka.test"]);
  });
  it("still answers normally when the email cannot be sent", async () => {
    env.EMAIL = { send: async () => Promise.reject(new Error("not verified")) };
    expect((await post("/password/forgot", { email: "ed@aka.test" })).status).toBe(200);
  });
  it("says so when email is not set up", async () => {
    delete env.EMAIL;
    expect((await post("/password/forgot", { email: "ed@aka.test" })).status).toBe(503);
  });
  it("never stores the link's token", async () => {
    const token = await askForLink();
    expect(JSON.stringify([...getMemoryStore().resetTokens])).not.toContain(token);
  });
  it("refuses an expired link", async () => {
    const token = await askForLink();
    for (const row of getMemoryStore().resetTokens.values()) row.expiresAt = new Date(Date.now() - 1);
    expect((await post("/password/reset", { token, password: NEW })).body.error).toBe("bad_link");
  });
  it("keeps the link usable after a password that is too short", async () => {
    const token = await askForLink();
    expect((await post("/password/reset", { token, password: "short" })).body.error).toBe("weak_password");
    expect((await post("/password/reset", { token, password: NEW })).status).toBe(200);
  });
  it("refuses a link for someone who is no longer an editor", async () => {
    const token = await askForLink();
    env.ADMIN_USERS = users.split(",")[1];
    expect((await post("/password/reset", { token, password: NEW })).body.error).toBe("bad_link");
  });
  it("limits emails per editor, requests per address and guesses at links", async () => {
    for (let i = 0; i < 5; i++) expect((await post("/password/forgot", { email: "ed@aka.test" }, { ip: `198.51.100.${i}` })).status).toBe(200);
    expect(sent).toHaveLength(3);
    for (let i = 0; i < 6; i++) await post("/password/forgot", { email: `x${i}@aka.test` });
    expect((await post("/password/forgot", { email: "amy@aka.test" })).status).toBe(429);
    for (let i = 0; i < 8; i++) expect((await post("/password/reset", { token: `guess${i}`, password: NEW })).status).toBe(400);
    expect((await post("/password/reset", { token: "guess", password: NEW })).status).toBe(429);
  });
  it("lets the editor back in even while someone is blocking their sign-in with wrong guesses", async () => {
    for (let i = 0; i < 20; i++) await post("/login", { email: "ed@aka.test", password: "guess" }, { ip: `198.51.100.${i}` });
    expect((await login(OLD)).status).toBe(429);
    const { body } = await post("/password/reset", { token: await askForLink(), password: NEW });
    expect(await me(body.token)).toBe(200);
  });
  it("refuses requests from another site", async () => {
    expect((await post("/password/forgot", { email: "ed@aka.test" }, { origin: "https://evil.test" })).status).toBe(403);
    expect((await post("/password/reset", { token: "x", password: NEW }, { origin: "https://evil.test" })).status).toBe(403);
  });
});

describe("change password", () => {
  it("needs a session and the current password", async () => {
    expect((await post("/password", { current: OLD, password: NEW })).status).toBe(401);
    const { token } = (await login(OLD)).body;
    expect((await post("/password", { current: "wrong", password: NEW }, { token })).body.error).toBe("wrong_password");
    expect((await post("/password", { current: OLD, password: "short" }, { token })).body.error).toBe("weak_password");
    expect(await me(token)).toBe(200);
  });
  it("keeps this device signed in and signs out the others", async () => {
    const here = (await login(OLD)).body.token;
    const other = (await login(OLD)).body.token;
    const res = await post("/password", { current: OLD, password: NEW }, { token: here });
    expect(res.status).toBe(200);
    expect(await me(res.body.token)).toBe(200);
    expect(await me(other)).toBe(401);
    expect((await login(NEW)).status).toBe(200);
  });
  it("blocks repeated wrong current passwords", async () => {
    const { token } = (await login(OLD)).body;
    for (let i = 0; i < 8; i++) await post("/password", { current: "wrong", password: NEW }, { token });
    expect((await post("/password", { current: OLD, password: NEW }, { token })).status).toBe(429);
  });
  it("lets the owner take over again by setting a new entry in ADMIN_USERS", async () => {
    const { token } = (await login(OLD)).body;
    const changed = (await post("/password", { current: OLD, password: NEW }, { token })).body.token;
    env.ADMIN_USERS = await makeUserEntry("ed@aka.test", "set by the owner today");
    expect((await login("set by the owner today")).status).toBe(200);
    expect((await login(NEW)).status).toBe(401);
    expect(await me(changed)).toBe(401);
  });
});
