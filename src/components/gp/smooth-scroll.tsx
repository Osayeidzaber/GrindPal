"use client";
import Lenis from "lenis";
import { useEffect } from "react";

/**
 * Soft, eased page scrolling (Lenis). Off under reduced motion (system setting or html.gp-reduce) and while a
 * focus session holds the screen. Scrollable panels inside (menus, sheets, chat) keep their own native scroll.
 */
export function SmoothScroll() {
  useEffect(() => {
    const html = document.documentElement;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || html.classList.contains("gp-reduce")) return;
    const lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 0.9, smoothWheel: true, allowNestedScroll: true, anchors: { offset: -80 } });
    (window as unknown as { __lenis?: Lenis }).__lenis = lenis; // the tour scrolls through Lenis so the two never fight
    let id = 0;
    const raf = (t: number) => {
      lenis.raf(t);
      id = requestAnimationFrame(raf);
    };
    id = requestAnimationFrame(raf);
    // Pause during a focus session (the screen is fixed) and when the student turns motion down in Settings.
    const sync = () => (html.hasAttribute("data-focusing") || html.classList.contains("gp-reduce") ? lenis.stop() : lenis.start());
    const mo = new MutationObserver(sync);
    mo.observe(html, { attributes: true, attributeFilter: ["data-focusing", "class"] });
    return () => { cancelAnimationFrame(id); mo.disconnect(); lenis.destroy(); delete (window as unknown as { __lenis?: Lenis }).__lenis; };
  }, []);
  return null;
}
