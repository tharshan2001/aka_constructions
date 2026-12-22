// The dashboard's sign-in token. It lives in this browser only and is sent as `Authorization: Bearer` (see backend/src/admin-auth.ts).
const KEY = "aka-admin-session";
const EVENT = "aka-admin-signed-out";

type Stored = { token: string; expiresAt: number };
export type SignOutReason = "expired" | "signed-out";

export function getToken(): string | null {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? "null") as Stored | null;
    if (!stored?.token || stored.expiresAt * 1000 < Date.now()) {
      localStorage.removeItem(KEY);
      return null;
    }
    return stored.token;
  } catch {
    return null;
  }
}

export function saveToken(token: string, expiresAt: number) {
  localStorage.setItem(KEY, JSON.stringify({ token, expiresAt } satisfies Stored));
}

/** Forgets the token and tells the dashboard to show the sign-in screen. `reason` picks the message shown there. */
export function clearToken(reason: "expired" | "signed-out" = "expired") {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Storage can be blocked; there is nothing to forget then.
  }
  window.dispatchEvent(new CustomEvent<SignOutReason>(EVENT, { detail: reason }));
}

export function onSignedOut(listener: (reason: SignOutReason) => void) {
  const handler = (event: Event) => listener((event as CustomEvent<SignOutReason>).detail ?? "expired");
  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
}
