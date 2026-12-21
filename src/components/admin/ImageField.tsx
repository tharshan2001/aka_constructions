"use client";

import { useId, useState } from "react";
import { ImageIcon, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MediaLibrary, Thumb } from "./MediaLibrary";

type Props = { value: string; onChange: (next: string) => void; label: string; error?: string; quietLabel?: boolean };

/** A picture field: a real preview and Change / Remove buttons. The raw address stays tucked away for the rare case it is needed. */
export function ImageField({ value, onChange, label, error, quietLabel }: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id} className={quietLabel ? "sr-only" : undefined}>
        {label}
      </Label>
      <div className="flex flex-wrap items-center gap-3">
        <Thumb key={value} url={value} className="h-24 w-36 shrink-0 rounded-md border" />
        <div className="flex flex-wrap gap-2">
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm" type="button" variant="outline" className="min-h-11 sm:min-h-8">
                <ImageIcon /> {value ? "Change photo" : "Choose photo"}
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Choose a photo</DialogTitle>
                <DialogDescription>Upload a new photo or pick one you uploaded before.</DialogDescription>
              </DialogHeader>
              <MediaLibrary
                onSelect={(url) => {
                  onChange(url);
                  setOpen(false);
                }}
              />
            </DialogContent>
          </Dialog>
          {value && (
            <Button size="sm" type="button" variant="ghost" className="min-h-11 sm:min-h-8" onClick={() => onChange("")}>
              <X /> Remove
            </Button>
          )}
        </div>
      </div>
      <details className="text-sm text-muted-foreground" open={!!error}>
        <summary className="w-fit cursor-pointer py-1 hover:text-foreground">Use an image address instead</summary>
        <Input id={id} className="mt-1" value={value} placeholder="https://…" aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} onChange={(e) => onChange(e.target.value)} />
      </details>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
