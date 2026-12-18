"use client";

import { useEffect, useRef } from "react";
import { Icon } from "@/components/icons";

export function Hero() {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.play().catch(() => {});
  }, []);

  return (
    <section
      id="home"
      className="relative flex min-h-[540px] w-full items-center overflow-hidden bg-charcoal-deep lg:min-h-[600px]"
    >
      <div className="hero-fallback-bg" aria-hidden="true" />
      <video
        ref={videoRef}
        className="hero-bg-media"
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        onCanPlay={(event) => {
          event.currentTarget.play().catch(() => {});
        }}
        poster="https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=1800&q=85"
        onError={(event) => {
          event.currentTarget.style.display = "none";
        }}
      >
        <source
          src="https://videos.pexels.com/video-files/2835998/2835998-hd_1920_1080_24fps.mp4"
          type="video/mp4"
        />
        <source
          src="https://assets.mixkit.co/videos/preview/mixkit-construction-site-with-cranes-at-sunset-4158-large.mp4"
          type="video/mp4"
        />
      </video>
      <div className="hero-overlay absolute inset-0" />

      <div className="relative z-[2] mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="max-w-xl">
          <p className="mb-3 font-display text-xs font-bold uppercase tracking-[0.2em] text-brand">
            We Build More Than Structures.
          </p>
          <h1 className="font-display text-5xl font-extrabold uppercase leading-[1.03] tracking-tight sm:text-6xl lg:text-[68px]">
            <span className="block text-white">We Build</span>
            <span className="block text-brand">Dreams.</span>
          </h1>
          <p className="mt-5 max-w-md text-sm leading-relaxed text-slate-300 sm:text-base">
            BuildCraft Constructions delivers innovative, reliable, and sustainable construction
            solutions for residential, commercial, and industrial projects.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <a
              href="#services"
              className="group inline-flex items-center gap-2 rounded bg-brand px-6 py-3.5 text-xs font-bold uppercase tracking-wider text-charcoal-deep shadow-lg transition-all hover:bg-brand-hover hover:shadow-xl sm:text-sm"
            >
              Our Services
              <Icon name="arrow-right" className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </a>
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
