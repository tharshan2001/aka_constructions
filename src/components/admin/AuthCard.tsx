import type { ReactNode } from "react";
import { withBase } from "@/lib/asset";

/** The centred box used by every screen an editor sees before signing in. */
export function AuthCard({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <main className="grid min-h-svh place-items-center bg-secondary/40 px-4 py-10">
      <div className="w-full max-w-sm rounded-xl border bg-background p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={withBase("/logo-mark.png")} alt="" className="size-10 shrink-0 rounded-md bg-primary/10 object-contain p-1.5" />
          <div className="leading-tight">
            <h1 className="font-display text-xl font-bold tracking-tight">{title}</h1>
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          </div>
        </div>
        {children}
      </div>
    </main>
  );
}
