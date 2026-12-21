"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

// The timelapse is the heaviest part of the page (code and frames), so its code is split into its own chunk
// and only fetched once the section is about to scroll into view.
const HouseTimelapse = dynamic(() => import("./HouseTimelapse").then((m) => m.HouseTimelapse), { ssr: false });

/**
 * Stands in for the timelapse until it is near the viewport. It keeps the same id and roughly the same height
 * (intro block plus the 350vh scroll track) so the page does not jump and "#build-sequence" links still land here.
 */
export function LazyHouseTimelapse() {
  const ref = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) {
      // Very old browsers: no way to tell when it is near, so load it right after mount.
      const frame = requestAnimationFrame(() => setNear(true));
      return () => cancelAnimationFrame(frame);
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  if (near) return <HouseTimelapse />;

  return (
    <section
      ref={ref}
      id="build-sequence"
      aria-label="Construction timelapse"
      className="border-t border-charcoal-border bg-charcoal-deep"
      style={{ minHeight: "calc(350vh + 320px)" }}
    />
  );
}
