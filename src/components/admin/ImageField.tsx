"use client";

import { useId, useState } from "react";
import { ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MediaLibrary, Thumb } from "./MediaLibrary";

type Props = { value: string; onChange: (next: string) => void; label: string; error?: string; quietLabel?: boolean };

/** A picture field: preview, a box to paste an address, and a button to upload or pick from the library. */
export function ImageField({ value, onChange, label, error, quietLabel }: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id} className={quietLabel ? "sr-only" : undefined}>
        {label}
      </Label>
      <div className="flex items-center gap-3">
        <Thumb key={value} url={value} className="size-14 shrink-0 rounded-md border" />
        <Input id={id} value={value} placeholder="Paste an image address, or choose one" aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} onChange={(e) => onChange(e.target.value)} />
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button type="button" variant="outline" className="shrink-0">
              <ImageIcon /> Choose
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Choose an image</DialogTitle>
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
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
