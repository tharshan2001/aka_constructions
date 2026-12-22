"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { BuildModel } from "@/lib/build-model-scene";
import { PHASES, drawBuildStage, phaseIndex } from "@/lib/build-stage-renderer";

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const pad = (n: number) => String(n).padStart(2, "0");

/**
 * A pinned, scroll-scrubbed construction sequence: the screen holds while the page scrolls underneath, and the
 * scroll position drives a four-stage build drawn on a canvas. One scroll path writes straight to the DOM (no
 * React state per frame) and only runs while the section is on screen.
 */
export function BuildStages() {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const hud = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const percent = useRef<HTMLSpanElement>(null);
  const [phase, setPhase] = useState(0);
  const phaseRef = useRef(0);

  useEffect(() => {
    const root = section.current;
    const cv = canvas.current;
    if (!root || !cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;

    const accent =
      getComputedStyle(root)
        .getPropertyValue("--accent-rgb")
        .trim()
        .split(/\s+/)
        .join(", ") || "245, 130, 32";
    let size = { w: 0, h: 0 };
    let progress = -1;
    let frame = 0;
    let onScreen = false;
    let model: BuildModel | null = null;
    let disposed = false;
    let loading = false;

    // The 3D model is fetched the first time the section is near the screen. Until it arrives (or if WebGL is
    // missing) the 2D wireframe drawing is what shows.
    const loadModel = () => {
      if (loading) return;
      loading = true;
      import("@/lib/build-model-scene")
        .then((m) => {
          const slot = host.current;
          if (disposed || !slot) return;
          const created = m.createBuildModel(size.w, size.h, accent);
          if (!created) return;
          created.dom.style.cssText =
            "position:absolute;inset:0;width:100%;height:100%";
          slot.appendChild(created.dom);
          cv.style.visibility = "hidden";
          model = created;
          fitModel();
          progress = -1;
          request();
        })
        .catch(() => {});
    };

    // Tell the model how much of the frame the readout (top) and the headline block (bottom) cover.
    const fitModel = () => {
      if (!model || !hud.current || !copy.current) return;
      const top = cv.getBoundingClientRect().top;
      model.setInsets(
        hud.current.getBoundingClientRect().bottom - top + 12,
        cv.clientHeight - (copy.current.getBoundingClientRect().top - top) + 12,
      );
    };

    const measure = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, cv.clientWidth);
      const h = Math.max(1, cv.clientHeight);
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      size = { w, h };
      model?.resize(w, h);
      fitModel();
      progress = -1; // force a redraw
    };

    const paint = () => {
      frame = 0;
      const rect = root.getBoundingClientRect();
      const scrollable = Math.max(1, root.offsetHeight - window.innerHeight);
      const next = clamp01(-rect.top / scrollable);
      if (next === progress) return;
      progress = next;
      if (model) model.render(next);
      else drawBuildStage(ctx, size.w, size.h, next, accent);

      if (bar.current) bar.current.style.width = `${Math.round(next * 100)}%`;
      if (percent.current)
        percent.current.textContent = pad(Math.round(next * 100));
      if (copy.current)
        copy.current.style.opacity = String(Math.max(0.6, 1 - next * 0.5));
      const idx = phaseIndex(next);
      if (idx !== phaseRef.current) {
        phaseRef.current = idx;
        setPhase(idx);
      }
    };

    const request = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };

    measure();
    request();

    const resize = new ResizeObserver(() => {
      measure();
      request();
    });
    resize.observe(cv);

    const io = new IntersectionObserver(
      ([entry]) => {
        const visible = entry.isIntersecting;
        if (visible === onScreen) return;
        onScreen = visible;
        if (visible) loadModel();
        if (visible) {
          window.addEventListener("scroll", request, { passive: true });
          request();
        } else {
          window.removeEventListener("scroll", request);
        }
      },
      { rootMargin: "100px 0px" },
    );
    io.observe(root);

    return () => {
      disposed = true;
      io.disconnect();
      resize.disconnect();
      model?.dispose();
      window.removeEventListener("scroll", request);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  const goTo = useCallback((at: number) => {
    const root = section.current;
    if (!root) return;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const top = root.getBoundingClientRect().top + window.scrollY;
    const scrollable = Math.max(1, root.offsetHeight - window.innerHeight);
    window.scrollTo({
      top: top + scrollable * at,
      behavior: reduced ? "auto" : "smooth",
    });
  }, []);

  const current = PHASES[phase];

  return (
    <section
      ref={section}
      id="build-stages"
      aria-label="Construction sequence"
      className="relative h-[270vh] w-full bg-charcoal-deep sm:h-[300vh]"
    >
      <div className="sticky top-0 flex h-[100svh] min-h-[540px] w-full items-center justify-center overflow-hidden">
        <canvas
          ref={canvas}
          role="img"
          aria-label="Model of a building going up in four stages, from foundation to handover"
          className="block h-full w-full"
        />
        <div
          ref={host}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-charcoal-deep/60 via-transparent to-charcoal-deep/90" />

        {/* Live HUD */}
        <div
          ref={hud}
          className="pointer-events-none absolute right-4 top-24 z-20 text-right sm:right-10"
        >
          <div className="inline-flex items-center gap-2.5 rounded-md border border-brand/40 bg-charcoal/90 px-3 py-2 backdrop-blur-md">
            <span className="h-2 w-2 animate-pulse rounded-full bg-brand" />
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-white sm:text-[11px]">
              Phase {pad(phase + 1)} — {current.title}
            </span>
          </div>
          <p className="mt-2 font-mono text-xs tracking-widest text-brand">
            PROGRESS <span ref={percent}>00</span>% • SEQ {pad(phase + 1)}/
            {pad(PHASES.length)}
          </p>
          <p className="mt-1 font-mono text-[10px] uppercase tracking-wider text-slate-400">
            {current.spec}
          </p>
        </div>

        {/* Headline, progress and phase buttons */}
        <div
          ref={copy}
          className="absolute bottom-10 left-4 right-4 z-20 max-w-2xl sm:bottom-14 sm:left-12 sm:right-auto"
        >
          <p className="mb-3 inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.24em] text-brand sm:text-xs">
            <span className="h-0.5 w-6 bg-brand" />
            Structural sequence • Turnkey delivery
          </p>
          <h2 className="font-display text-4xl [@media(max-height:720px)]:text-3xl font-bold leading-[1.04] tracking-tight text-white sm:text-6xl">
            Engineered to Endure.
            <br />
            <span className="text-brand">Built on Schedule.</span>
          </h2>
          <p className="mt-4 max-w-lg text-xs [@media(max-height:720px)]:hidden leading-relaxed text-slate-300 sm:text-sm">
            From excavation and structural frame to services integration and
            handover, every stage is planned, inspected and signed off before
            the next one starts.
          </p>
          <div className="mt-5 h-1 w-56 overflow-hidden rounded-full bg-white/15 sm:w-64">
            <div ref={bar} className="h-full w-0 bg-brand" />
          </div>
          <div
            className="mt-4 flex flex-wrap gap-2"
            role="group"
            aria-label="Jump to a build stage"
          >
            {PHASES.map((p, i) => (
              <button
                key={p.id}
                type="button"
                onClick={() => goTo(p.at)}
                aria-pressed={i === phase}
                className={
                  i === phase
                    ? "rounded bg-brand px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-charcoal-deep"
                    : "rounded border border-white/15 bg-charcoal/90 px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-200 transition-colors hover:border-brand"
                }
              >
                {pad(i + 1)} {p.short}
              </button>
            ))}
          </div>
        </div>

        <div className="pointer-events-none absolute bottom-8 right-12 z-20 hidden items-center gap-3 font-mono text-[10px] uppercase tracking-[0.22em] text-slate-400 sm:flex">
          <span>Scroll to build</span>
          <span className="h-px w-8 bg-brand" />
        </div>
      </div>
    </section>
  );
}
