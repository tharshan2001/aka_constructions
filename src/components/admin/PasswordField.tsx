"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Same limit as the server (backend/src/admin.ts). */
export const PASSWORD_MIN = 12;

type Props = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** "new-password" lets the browser suggest and save a strong one. */
  autoComplete: "current-password" | "new-password";
  hint?: string;
  disabled?: boolean;
  autoFocus?: boolean;
};

export function PasswordField({ id, label, value, onChange, autoComplete, hint, disabled, autoFocus }: Props) {
  const [show, setShow] = useState(false);
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type={show ? "text" : "password"}
          autoComplete={autoComplete}
          required
          minLength={autoComplete === "new-password" ? PASSWORD_MIN : undefined}
          maxLength={200}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className="pr-11"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          autoFocus={autoFocus}
        />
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
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}
