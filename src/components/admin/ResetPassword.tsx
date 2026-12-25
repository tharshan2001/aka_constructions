"use client";

import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/admin-api";
import { AuthCard } from "./AuthCard";
import { PASSWORD_MIN, PasswordField } from "./PasswordField";

/** Opened from the emailed link: choose a new password, then go straight into the dashboard. */
export function ResetPassword({ token, onSignedIn, onAskAgain, onSignIn }: { token: string; onSignedIn: (email: string) => void; onAskAgain: () => void; onSignIn: (notice?: string) => void }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [badLink, setBadLink] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const email = await api.resetPassword(token, password);
      try {
        onSignedIn(await api.login(email, password));
      } catch {
        onSignIn("Your password was changed. Sign in with the new one.");
      }
    } catch (problem) {
      setBadLink(problem instanceof ApiError && problem.code === "bad_link");
      setError(problem instanceof Error ? problem.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Choose a new password" subtitle="AKA Construction Works">
      {error && (
        <Alert variant="destructive" className="mb-4" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {badLink ? (
        <Button type="button" className="min-h-11 w-full" onClick={onAskAgain}>
          Get a new link
        </Button>
      ) : (
        <form onSubmit={submit} className="grid gap-4">
          <PasswordField id="reset-password" label="New password" autoComplete="new-password" autoFocus value={password} onChange={setPassword} disabled={busy} hint={`At least ${PASSWORD_MIN} characters. Three or four random words work well.`} />
          <Button type="submit" className="min-h-11 w-full" disabled={busy || password.length < PASSWORD_MIN}>
            {busy ? (
              <>
                <Loader2 className="animate-spin" /> Saving
              </>
            ) : (
              "Save and sign in"
            )}
          </Button>
        </form>
      )}
      <Button type="button" variant="link" className="mt-3 min-h-11 px-0" onClick={() => onSignIn()}>
        Back to sign in
      </Button>
    </AuthCard>
  );
}
