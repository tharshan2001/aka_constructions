"use client";

import { useEffect, type RefObject } from "react";

/** Largest shift in px. Cards in one grid row sit side by side, so this only staggers them; it can never make rows overlap. */
const MAX_SHIFT = 10;
/** Shift per pixel between the grid's centre and the screen's centre. Neighbours drift the opposite way. */
const SPEED = 0.018;

/**
 * Gentle depth for a grid: every child marked `data-parallax` drifts a few pixels against its neighbour as the
 * grid scrolls past. Styles are written straight to the elements (no React state while scrolling), the work only
 * runs while the grid is on screen, and it is off on phones and for visitors who asked for less motion.
 * Put the marker on a wrapper, never on an element that has its own transform or transition.
 */
export function useParallax(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const wide = window.matchMedia("(min-width: 768px)");
    let onScreen = false;
    let listening = false;
    let frame = 0;

    const items = () => root.querySelectorAll<HTMLElement>("[data-parallax]");

    const reset = () => {
      items().forEach((el) => {
        el.style.transform = "";
        el.style.willChange = "";
      });
    };

    const paint = () => {
      frame = 0;
      const rect = root.getBoundingClientRect();
      const away = rect.top + rect.height / 2 - window.innerHeight / 2;
      items().forEach((el, index) => {
        const shift = Math.max(
          -MAX_SHIFT,
          Math.min(MAX_SHIFT, away * SPEED * (index % 2 === 0 ? 1 : -1)),
        );
        el.style.willChange = "transform";
        el.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0)`;
      });
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };

    const sync = () => {
      const run = onScreen && wide.matches && !reduced.matches;
      if (run && !listening) {
        window.addEventListener("scroll", schedule, { passive: true });
        window.addEventListener("resize", schedule);
        listening = true;
        schedule();
      } else if (!run && listening) {
        window.removeEventListener("scroll", schedule);
        window.removeEventListener("resize", schedule);
        listening = false;
      }
      if (!wide.matches || reduced.matches) reset();
    };

    const watcher = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting;
        sync();
      },
      { rootMargin: "150px 0px" },
    );
    watcher.observe(root);
    wide.addEventListener("change", sync);
    reduced.addEventListener("change", sync);

    return () => {
      watcher.disconnect();
      wide.removeEventListener("change", sync);
      reduced.removeEventListener("change", sync);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame) cancelAnimationFrame(frame);
      reset();
    };
  }, [ref]);
}
