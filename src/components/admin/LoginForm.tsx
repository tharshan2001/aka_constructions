"use client";

import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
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
            <Input id="login-password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} disabled={busy} />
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
