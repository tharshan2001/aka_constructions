#!/usr/bin/env node
// Makes the two secrets the dashboard login needs. Nothing is sent anywhere: the output is printed to your terminal.
//
//   npm run admin:user -- ed@example.com     asks for a password (typing is hidden) and prints one ADMIN_USERS entry
//   npm run admin:secret                      prints a random ADMIN_SESSION_SECRET
//
// Then store them on the Worker (paste when asked), from the backend folder:
//   npx wrangler secret put ADMIN_USERS
//   npx wrangler secret put ADMIN_SESSION_SECRET
// ADMIN_USERS holds every editor, comma separated: entry1,entry2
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
  process.stdout.write(question);
  const stdin = process.stdin;
  if (!stdin.isTTY) {
    return pipedLines().then((lines) => {
      process.stdout.write("\n");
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
        process.stdout.write("\n");
        resolve(value);
      } else if (char === "\u007f") value = value.slice(0, -1);
      else value += char;
    };
    stdin.on("data", onData);
  });
}

const command = process.argv[2] ?? "";

if (command === "secret") {
  console.log(b64url(crypto.getRandomValues(new Uint8Array(36))));
} else if (command === "user") {
  const email = (process.argv[3] ?? "").trim().toLowerCase();
  if (!/^[^\s@,=]+@[^\s@,=]+\.[^\s@,=]+$/.test(email)) {
    console.error("Usage: npm run admin:user -- editor@example.com");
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
  console.log(`\nADMIN_USERS entry (the password is not in it):\n${email}=${b64url(salt)}.${b64url(new Uint8Array(bits))}`);
} else {
  console.error("Use: admin-user.mjs user <email>   or   admin-user.mjs secret");
  process.exit(1);
}
