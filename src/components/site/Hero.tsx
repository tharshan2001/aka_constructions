"use client";

import { useEffect, useRef } from "react";
import { Icon } from "@/components/icons";
import { useSite } from "@/components/site/SiteProvider";
import { useContent } from "@/components/site/ContentProvider";
import { useHeroVideo } from "@/hooks/use-hero-video";
import { withBase } from "@/lib/asset";
import { imageSet } from "@/lib/image-set";

export function Hero() {
  const { settings } = useContent();
  const videoRef = useRef<HTMLVideoElement>(null);
  const { openQuote } = useSite();
  const showVideo = useHeroVideo();

  useEffect(() => {
    videoRef.current?.play().catch(() => {});
  }, [showVideo]);

  return (
    <section
      id="home"
      className="relative flex min-h-[min(calc(100svh-5rem),48rem)] w-full items-center overflow-hidden bg-charcoal-deep lg:min-h-[min(calc(100svh-12.4rem),46rem)]"
    >
      {/* The photo is the first thing people see, so it loads first. The video covers it once it can play. */}
      <img
        {...imageSet(settings.hero.poster, [640, 960, 1280, 1800])}
        sizes="100vw"
        alt=""
        fetchPriority="high"
        className="hero-bg-media hero-ken-burns"
      />
      {showVideo && (
        <video
          ref={videoRef}
          className="hero-bg-media"
          src={withBase("/hero.mp4")}
          autoPlay
          loop
          muted
          playsInline
          aria-hidden="true"
          onError={(event) => {
            event.currentTarget.style.display = "none";
          }}
        />
      )}
      <div className="hero-overlay absolute inset-0" />

      <div className="relative z-[2] mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="max-w-xl">
          <p className="mb-3 font-display text-xs font-bold uppercase tracking-[0.2em] text-brand">
            {settings.hero.eyebrow}
          </p>
          <h1 className="font-display text-5xl font-extrabold uppercase leading-[1.03] tracking-tight sm:text-6xl lg:text-[4.25rem]">
            <span className="block text-white">{settings.hero.titleLine1}</span>
            <span className="block text-brand">{settings.hero.titleLine2}</span>
            {/* The words people search for. Part of the main heading, so Google reads what the company is and where. */}
            <span className="mt-4 block text-lg font-bold normal-case leading-snug tracking-normal text-white sm:text-xl">
              Construction company and house builders in Colombo
            </span>
          </h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-300 sm:text-base">
            {settings.hero.body}
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => openQuote()}
              className="group inline-flex items-center gap-2 rounded bg-brand px-6 py-3.5 text-xs font-bold uppercase tracking-wider text-charcoal-deep shadow-lg transition-all hover:bg-brand-hover hover:shadow-xl sm:text-sm"
            >
              Get a free quote
              <Icon name="arrow-right" className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </button>
            <a
              href="#projects"
              className="group inline-flex items-center gap-2 rounded border border-white/70 px-6 py-3.5 text-xs font-bold uppercase tracking-wider text-white transition-all hover:border-white hover:bg-white/10 sm:text-sm"
            >
              View Projects
              <Icon name="arrow-right" className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
