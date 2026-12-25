import type { Env } from "./env";

const signature = "AKA Construction Works, site dashboard";

async function send(env: Env, to: string, subject: string, lines: string[]) {
  if (!env.EMAIL || !env.EMAIL_FROM) return;
  await env.EMAIL.send({ from: { email: env.EMAIL_FROM, name: "AKA site dashboard" }, to, subject, text: [...lines, "", signature].join("\n") });
}

/** The token sits after the "#", so browsers never send it to a server or to another site. */
export const sendResetLink = (env: Env, to: string, token: string) =>
  send(env, to, "Reset your dashboard password", [
    "Someone asked to reset the password for your site dashboard.",
    "",
    "Open this link to choose a new password:",
    `${env.ADMIN_URL}#/reset/${token}`,
    "",
    "The link works once and expires in 30 minutes.",
    "If this was not you, ignore this email. Your password has not changed.",
  ]);

/** A heads-up, so an editor finds out if someone else did it. A failed email must not undo the change. */
export const sendPasswordChanged = (env: Env, to: string) =>
  send(env, to, "Your dashboard password was changed", [
    "The password for your site dashboard was just changed, and all other devices were signed out.",
    "",
    "If this was not you, reset it now with \"Forgot password?\" on the sign-in page:",
    `${env.ADMIN_URL}`,
  ]).catch((error) => console.error("password notice failed", error instanceof Error ? error.message : error));
