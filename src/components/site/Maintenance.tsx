import { withBase } from "@/lib/asset";

/** Shown instead of the whole home page while MAINTENANCE_MODE is on in src/app/page.tsx. */
export function Maintenance() {
  return (
    <main className="site-root flex min-h-screen flex-col items-center justify-center bg-charcoal-deep px-6 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={withBase("/logo-full.png")}
        alt="AKA Construction Works"
        className="mb-10 h-16 w-auto"
      />
      <h1 className="font-display text-3xl font-extrabold text-white sm:text-5xl">
        We&rsquo;ll be back soon.
      </h1>
      <p className="mt-4 max-w-md text-sm text-slate-300 sm:text-base">
        Our website is down for a short while. Thank you for your patience.
      </p>
    </main>
  );
}
