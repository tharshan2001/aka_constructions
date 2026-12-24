import { useSyncExternalStore } from "react";

const QUERY = "(min-width: 768px) and (prefers-reduced-motion: no-preference)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function allowed() {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return window.matchMedia(QUERY).matches && !connection?.saveData;
}

/** Whether to load the background video: not on phones, with reduced motion, or when the browser is saving data. */
export const useHeroVideo = () => useSyncExternalStore(subscribe, allowed, () => false);
