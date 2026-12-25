"use client";

import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/admin-api";
import { AuthCard } from "./AuthCard";

/** Asks for an email and has the server send a reset link. */
export function ForgotPassword({ initialEmail, onBack }: { initialEmail: string; onBack: () => void }) {
  const [email, setEmail] = useState(initialEmail);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.forgotPassword(email);
      setSent(true);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Reset password" subtitle="AKA Construction Works">
      {sent ? (
        // The server answers the same for every address, so this must not claim that an account exists.
        <div role="status" className="grid gap-3 text-sm leading-relaxed">
          <p>
            If <strong className="break-all">{email.trim()}</strong> can sign in here, a reset link is on its way. It works once, for 30 minutes.
          </p>
          <p className="text-muted-foreground">Nothing after a few minutes? Check your spam folder and that the address is right.</p>
        </div>
      ) : (
        <form onSubmit={submit} className="grid gap-4">
          {error && (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <div className="grid gap-2">
            <Label htmlFor="forgot-email">Email</Label>
            <Input id="forgot-email" type="email" autoComplete="username" required autoFocus maxLength={200} aria-describedby="forgot-hint" value={email} onChange={(e) => setEmail(e.target.value)} disabled={busy} />
            <p id="forgot-hint" className="text-xs text-muted-foreground">
              Use the address you sign in with. We will email you a link to choose a new password.
            </p>
          </div>
          <Button type="submit" className="min-h-11 w-full" disabled={busy || !email.trim()}>
            {busy ? (
              <>
                <Loader2 className="animate-spin" /> Sending
              </>
            ) : (
              "Email me a link"
            )}
          </Button>
        </form>
      )}
      <Button type="button" variant="link" className="mt-3 min-h-11 px-0" onClick={onBack}>
        Back to sign in
      </Button>
    </AuthCard>
  );
}
