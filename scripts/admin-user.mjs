#!/usr/bin/env node
// Makes the two secrets the dashboard login needs and stores them on the Worker. Nothing else is sent anywhere.
//
//   node scripts/admin-user.mjs set-secret              makes a random ADMIN_SESSION_SECRET and uploads it
//   node scripts/admin-user.mjs set-user ed@example.com asks for a password (hidden) and uploads ADMIN_USERS
//
// `set-user` replaces the whole editor list. For several editors, use `user <email>` once per editor (it prints one
// line each, prompts on stderr), join the lines with commas, and store the result with
//   npx wrangler secret put ADMIN_USERS --name aka-api
//   node scripts/admin-user.mjs secret | ...            prints just the value, for piping elsewhere
import { spawn } from "node:child_process";
import { webcrypto as crypto } from "node:crypto";

const ITERATIONS = 100_000; // must match PBKDF2_ITERATIONS in backend/src/admin-auth.ts
const b64url = (bytes) => Buffer.from(bytes).toString("base64url");

// When input is piped (tests, password managers) read every line up front; otherwise read keystrokes with echo off.
let piped = null;
async function pipedLines() {
  if (piped) return piped;
  let data = "";
  for await (const chunk of process.stdin) data += chunk;
  piped = data.split("\n").map((line) => line.replace(/\r$/, ""));
  return piped;
}

function askHidden(question) {
  process.stderr.write(question);
  const stdin = process.stdin;
  if (!stdin.isTTY) {
    return pipedLines().then((lines) => {
      process.stderr.write("\n");
      return lines.shift() ?? "";
    });
  }
  return new Promise((resolve) => {
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let value = "";
    const onData = (char) => {
      if (char === "\u0003") process.exit(130); // Ctrl+C
      if (char === "\r" || char === "\n") {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.off("data", onData);
        process.stderr.write("\n");
        resolve(value);
      } else if (char === "\u007f") value = value.slice(0, -1);
      else value += char;
    };
    stdin.on("data", onData);
  });
}

// On a screen print a normal line; when piped, print the bare value with no trailing newline.
const emit = (value) => process.stdout.write(process.stdout.isTTY ? `${value}\n` : value);

/** Hands a value to `wrangler secret put` on its standard input, so it never appears on screen or in shell history. */
function upload(name, value) {
  return new Promise((resolve) => {
    const child = spawn("npx", ["wrangler", "secret", "put", name, "--name", "aka-api"], { stdio: ["pipe", "inherit", "inherit"] });
    child.stdin.end(value);
    child.on("close", (code) => resolve(code ?? 1));
  });
}

const command = process.argv[2] ?? "";

if (command === "secret" || command === "set-secret") {
  const secret = b64url(crypto.getRandomValues(new Uint8Array(36)));
  if (command === "set-secret") process.exit(await upload("ADMIN_SESSION_SECRET", secret));
  emit(secret);
} else if (command === "user" || command === "set-user") {
  const email = (process.argv[3] ?? "").trim().toLowerCase();
  if (!/^[^\s@,=]+@[^\s@,=]+\.[^\s@,=]+$/.test(email)) {
    console.error("Usage: node scripts/admin-user.mjs set-user editor@example.com");
    process.exit(1);
  }
  const password = await askHidden(`Password for ${email} (min 12 characters, hidden): `);
  if (password.length < 12) {
    console.error("That password is too short. Use at least 12 characters (a few random words is fine).");
    process.exit(1);
  }
  if ((await askHidden("Type it again: ")) !== password) {
    console.error("The two passwords do not match.");
    process.exit(1);
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS }, key, 256);
  const entry = `${email}=${b64url(salt)}.${b64url(new Uint8Array(bits))}`;
  if (command === "set-user") {
    console.error("Password accepted. Uploading the hash (not the password) to the Worker...");
    process.exit(await upload("ADMIN_USERS", entry));
  }
  console.error("Done. The entry below holds a hash, not your password.");
  emit(entry);
} else {
  console.error("Use: admin-user.mjs set-user <email>   or   admin-user.mjs set-secret");
  process.exit(1);
}
