"use client";

import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, ApiError } from "@/lib/admin-api";
import { AuthCard } from "./AuthCard";
import { PasswordField } from "./PasswordField";

/** The dashboard's sign-in screen. `notice` explains why the editor is back here (for example, an expired session). */
export function LoginForm({ onSignedIn, onForgot, notice }: { onSignedIn: (email: string) => void; onForgot: (typedEmail: string) => void; notice?: string }) {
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
    <AuthCard title="Site dashboard" subtitle="AKA Construction Works">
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
        <PasswordField id="login-password" label="Password" autoComplete="current-password" value={password} onChange={setPassword} disabled={busy} />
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
      <Button type="button" variant="link" className="mt-3 min-h-11 px-0" onClick={() => onForgot(email)}>
        Forgot password?
      </Button>
    </AuthCard>
  );
}
