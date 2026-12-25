"use client";

import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/admin-api";
import { PASSWORD_MIN, PasswordField } from "./PasswordField";

export function ChangePassword({ email }: { email: string }) {
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.changePassword(current, password);
      setCurrent("");
      setPassword("");
      toast.success("Password changed. Other devices were signed out.");
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid max-w-md gap-5 rounded-xl border bg-background p-5 sm:p-6">
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {/* Tells password managers which account to update. */}
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      <PasswordField id="current-password" label="Current password" autoComplete="current-password" value={current} onChange={setCurrent} disabled={busy} />
      <PasswordField id="new-password" label="New password" autoComplete="new-password" value={password} onChange={setPassword} disabled={busy} hint={`At least ${PASSWORD_MIN} characters. Three or four random words work well.`} />
      <Button type="submit" className="min-h-11 justify-self-start" disabled={busy || !current || password.length < PASSWORD_MIN}>
        {busy ? (
          <>
            <Loader2 className="animate-spin" /> Saving
          </>
        ) : (
          "Change password"
        )}
      </Button>
    </form>
  );
}
