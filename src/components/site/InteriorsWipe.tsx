"use client";

import { useRef, useState } from "react";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const ROOMS = [
  { id: "living", label: "Living" },
  { id: "lounge", label: "Lounge" },
  { id: "bed", label: "Bedroom" },
  { id: "stair", label: "Staircase" },
  { id: "bath", label: "Bath" },
] as const;

const photo = (room: string, light: "day" | "eve") =>
  `${BASE}/house/int_${room}_${light}.webp`;

/**
 * Daylight against evening lighting for the same room, with a draggable divider. The divider position is
 * written straight to the elements while dragging (no re-render per pointer move) and is also a keyboard
 * slider, so it works with arrow keys.
 */
export function InteriorsWipe() {
  const [room, setRoom] = useState<(typeof ROOMS)[number]["id"]>("living");
  const frame = useRef<HTMLDivElement>(null);
  const evening = useRef<HTMLDivElement>(null);
  const divider = useRef<HTMLDivElement>(null);
  const pos = useRef(50);
  const dragging = useRef(false);

  const place = (pct: number) => {
    const v = Math.max(0, Math.min(100, pct));
    pos.current = v;
    if (evening.current) evening.current.style.clipPath = `inset(0 0 0 ${v}%)`;
    if (divider.current) {
      divider.current.style.left = `${v}%`;
      divider.current.setAttribute("aria-valuenow", String(Math.round(v)));
    }
  };

  const fromPointer = (clientX: number) => {
    const rect = frame.current?.getBoundingClientRect();
    if (rect && rect.width) place(((clientX - rect.left) / rect.width) * 100);
  };

  return (
    <section
      id="interiors"
      className="border-t border-slate-200 bg-slate-50 py-16 lg:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-6 lg:mb-10 lg:flex-row lg:items-end">
          <div>
            <p className="mb-2.5 font-mono text-xs font-bold uppercase tracking-[0.2em] text-brand-ink">
              Interior fit-out
            </p>
            <h2 className="font-display text-3xl font-extrabold leading-tight text-charcoal sm:text-4xl">
              Daylight vs. Evening Ambience
            </h2>
          </div>
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label="Choose a room"
          >
            {ROOMS.map((r) => (
              <button
                key={r.id}
                type="button"
                aria-pressed={room === r.id}
                onClick={() => setRoom(r.id)}
                className={
                  room === r.id
                    ? "rounded-full border border-charcoal bg-charcoal px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-wider text-white"
                    : "rounded-full border border-slate-300 bg-white px-4 py-2 font-mono text-[11px] uppercase tracking-wider text-slate-600 transition-colors hover:border-brand hover:text-charcoal"
                }
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <div
          ref={frame}
          className="relative aspect-[4/3] w-full cursor-ew-resize touch-pan-y select-none overflow-hidden rounded-2xl border border-slate-200 bg-charcoal-deep shadow-lg sm:aspect-[16/9]"
          onPointerDown={(e) => {
            dragging.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            fromPointer(e.clientX);
          }}
          onPointerMove={(e) => dragging.current && fromPointer(e.clientX)}
          onPointerUp={() => (dragging.current = false)}
          onPointerCancel={() => (dragging.current = false)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            loading="lazy"
            src={photo(room, "day")}
            alt={`${room} in daylight`}
            draggable={false}
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div
            ref={evening}
            className="absolute inset-0"
            style={{ clipPath: "inset(0 0 0 50%)" }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              loading="lazy"
              src={photo(room, "eve")}
              alt={`${room} in evening light`}
              draggable={false}
              className="h-full w-full object-cover"
            />
          </div>

          <span className="pointer-events-none absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-charcoal">
            Daylight
          </span>
          <span className="pointer-events-none absolute right-4 top-4 rounded-full border border-brand/50 bg-charcoal-deep/85 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-brand backdrop-blur-md">
            Evening
          </span>

          <div
            ref={divider}
            role="slider"
            tabIndex={0}
            aria-label="Compare daylight and evening"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={50}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft") place(pos.current - 5);
              else if (e.key === "ArrowRight") place(pos.current + 5);
              else return;
              e.preventDefault();
            }}
            className="absolute bottom-0 top-0 z-10 w-0.5 -translate-x-1/2 bg-brand focus-visible:outline-offset-8"
            style={{ left: "50%" }}
          >
            <span className="absolute left-1/2 top-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-brand bg-charcoal-deep/90 text-brand shadow-lg">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                aria-hidden="true"
              >
                <path d="M8 7l-5 5 5 5M16 7l5 5-5 5" />
              </svg>
            </span>
          </div>
        </div>
        <p className="mt-4 text-center font-mono text-xs text-slate-500">
          Drag the divider, or use the arrow keys, to move from natural daylight
          to warm evening lighting.
        </p>
      </div>
    </section>
  );
}
