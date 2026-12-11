"use client";
import { useSyncExternalStore } from "react";

// Reduced motion that is safe to render with: the server (and the first client render during hydration) always
// says "false", then it switches to the real value, so markup never mismatches. It honours both the system setting
// and GrindPal's own Settings → Reduce motion (the `gp-reduce` class on <html>), which motion's hook ignores.
const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", onChange);
  const mo = new MutationObserver(onChange);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => {
    mq.removeEventListener("change", onChange);
    mo.disconnect();
  };
}
const read = () => window.matchMedia(QUERY).matches || document.documentElement.classList.contains("gp-reduce");

export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, read, () => false);
}
