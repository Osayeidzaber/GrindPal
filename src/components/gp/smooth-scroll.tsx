"use client";
import Lenis from "lenis";
import { useEffect } from "react";

/**
 * Soft, eased page scrolling (Lenis). Off under reduced motion (system setting or html.gp-reduce) and while a
 * focus session holds the screen. Scrollable panels inside (menus, sheets, chat) keep their own native scroll.
 */
export function SmoothScroll() {
  // While a text field has focus, pause decorative motion (Pal's SVG bob/float repaint on the main thread every
  // frame) so every keystroke gets the whole frame. Lenis keeps running: it only works on scroll.
  useEffect(() => {
    const field = (t: EventTarget | null) =>
      t instanceof HTMLElement && (t.isContentEditable || t.tagName === "TEXTAREA" || (t.tagName === "INPUT" && !/^(checkbox|radio|range|button|submit|file|color)$/.test((t as HTMLInputElement).type)));
    const on = (e: FocusEvent) => field(e.target) && document.documentElement.setAttribute("data-typing", "");
    const off = (e: FocusEvent) => field(e.target) && !field(e.relatedTarget) && document.documentElement.removeAttribute("data-typing");
    document.addEventListener("focusin", on);
    document.addEventListener("focusout", off);
    return () => (document.removeEventListener("focusin", on), document.removeEventListener("focusout", off));
  }, []);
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
