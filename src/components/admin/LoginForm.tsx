"use client";

import { useState, type FormEvent } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, ApiError } from "@/lib/admin-api";
import { withBase } from "@/lib/asset";

/** The dashboard's sign-in screen. `notice` explains why the editor is back here (for example, an expired session). */
export function LoginForm({ onSignedIn, notice }: { onSignedIn: (email: string) => void; notice?: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      onSignedIn(await api.login(email, password));
    } catch (problem) {
      setPassword("");
      setError(
        problem instanceof ApiError && (problem.status === 401 || problem.status === 429 || problem.status === 400)
          ? (problem.message === problem.code ? "That email and password do not match." : problem.message)
          : problem instanceof ApiError && problem.status === 503
            ? "Sign-in is not set up on the server yet. Ask the site owner to finish the login setup."
            : problem instanceof Error
              ? problem.message
              : "Something went wrong. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-svh place-items-center bg-secondary/40 px-4 py-10">
      <div className="w-full max-w-sm rounded-xl border bg-background p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={withBase("/logo-mark.png")} alt="" className="size-10 shrink-0 rounded-md bg-primary/10 object-contain p-1.5" />
          <div className="leading-tight">
            <h1 className="font-display text-xl font-bold tracking-tight">Site dashboard</h1>
            <p className="text-sm text-muted-foreground">AKA Construction Works</p>
          </div>
        </div>

        {notice && !error && (
          <Alert className="mb-4">
            <AlertDescription>{notice}</AlertDescription>
          </Alert>
        )}
        {error && (
          <Alert variant="destructive" className="mb-4" role="alert">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={submit} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="login-email">Email</Label>
            <Input id="login-email" type="email" autoComplete="username" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} disabled={busy} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="login-password">Password</Label>
            <div className="relative">
              <Input id="login-password" type={show ? "text" : "password"} autoComplete="current-password" required className="pr-11" value={password} onChange={(e) => setPassword(e.target.value)} disabled={busy} />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                aria-label={show ? "Hide password" : "Show password"}
                aria-pressed={show}
                className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>
          <Button type="submit" className="min-h-11 w-full" disabled={busy || !email || !password}>
            {busy ? (
              <>
                <Loader2 className="animate-spin" /> Signing in
              </>
            ) : (
              "Sign in"
            )}
          </Button>
        </form>
        <p className="mt-5 text-xs text-muted-foreground">Forgot your password? Ask the site owner to set a new one.</p>
      </div>
    </main>
  );
}
