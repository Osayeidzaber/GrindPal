"use client";
import { useEffect } from "react";
import autoAnimate from "@formkit/auto-animate";

/**
 * One motion layer for the whole site (app and landing). It adds behaviour to existing markup, without changing the design:
 *  - Connected light: the soft mint light follows the mouse across every nearby tile, so the grid feels like one surface.
 *  - Magnetic primary buttons: they lean a few pixels toward the mouse.
 *  - Tick feedback: ticking any checkbox gives a small burst (and a tiny vibration on phones).
 *  - Animated lists: rows slide in, out and into their new order (deletes and undos animate back to the same spot).
 * Everything is interruptible (transitions, not fixed timelines) and switches off with reduced motion.
 */
const TILE = ".t, .gp-tile, .gp-hero, .lp2-tile, .gp-list";
const MAGNET = ".btn.pri, .gp-primary, .lp2-cta";
const LISTS = ".gp-list, .alist, [data-animate], .goal-path, .gp-drawer-grp";

export function MotionKit() {
  useEffect(() => {
    const reduce = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("gp-reduce");
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const cleanups: (() => void)[] = [];

    // ── Connected light + magnetic buttons (mouse only) ──
    if (fine) {
      let raf = 0;
      let px = 0, py = 0;
      let lit: Element[] = [];
      let magnet: HTMLElement | null = null;
      // The tile list is refreshed at most every 0.8s, not looked up on every mouse move.
      let tiles: NodeListOf<HTMLElement> | null = null;
      let tilesAt = 0;
      const frame = () => {
        raf = 0;
        const next: Element[] = [];
        if (!tiles || performance.now() - tilesAt > 800) {
          tiles = document.querySelectorAll<HTMLElement>(TILE);
          tilesAt = performance.now();
        }
        for (const el of tiles) {
          const r = el.getBoundingClientRect();
          if (r.bottom < -50 || r.top > innerHeight + 50) continue;
          // Distance from the cursor to the tile's edge: tiles within reach share the same light.
          const dx = Math.max(r.left - px, 0, px - r.right);
          const dy = Math.max(r.top - py, 0, py - r.bottom);
          if (Math.hypot(dx, dy) > 120) continue;
          el.style.setProperty("--mx", `${px - r.left}px`);
          el.style.setProperty("--my", `${py - r.top}px`);
          el.setAttribute("data-glow", "");
          next.push(el);
        }
        for (const el of lit) if (!next.includes(el)) el.removeAttribute("data-glow");
        lit = next;

        // Magnetic: pull the nearest primary button a little toward the cursor.
        const target = document.elementFromPoint(px, py)?.closest<HTMLElement>(MAGNET) ?? null;
        if (magnet && magnet !== target) magnet.style.translate = "";
        magnet = target;
        if (target && !reduce()) {
          const r = target.getBoundingClientRect();
          const mx = ((px - (r.left + r.width / 2)) / r.width) * 8;
          const my = ((py - (r.top + r.height / 2)) / r.height) * 6;
          target.style.translate = `${mx.toFixed(1)}px ${my.toFixed(1)}px`;
        }
      };
      const move = (e: PointerEvent) => {
        px = e.clientX;
        py = e.clientY;
        if (!raf) raf = requestAnimationFrame(frame);
      };
      const leave = () => {
        for (const el of lit) el.removeAttribute("data-glow");
        lit = [];
        if (magnet) magnet.style.translate = "";
      };
      window.addEventListener("pointermove", move, { passive: true });
      document.documentElement.addEventListener("pointerleave", leave);
      cleanups.push(() => (window.removeEventListener("pointermove", move), document.documentElement.removeEventListener("pointerleave", leave), cancelAnimationFrame(raf)));
    }

    // ── Tick feedback: a burst from any checkbox that becomes checked ──
    const burst = (el: Element) => {
      if (reduce()) return;
      const r = el.getBoundingClientRect();
      const b = document.createElement("span");
      b.className = "gp-burst";
      b.style.left = `${r.left + r.width / 2}px`;
      b.style.top = `${r.top + r.height / 2}px`;
      for (let i = 0; i < 8; i++) b.appendChild(document.createElement("i")).style.setProperty("--a", `${i * 45}deg`);
      document.body.appendChild(b);
      setTimeout(() => b.remove(), 650);
      navigator.vibrate?.(8);
    };
    const onChange = (e: Event) => {
      const t = e.target as HTMLInputElement;
      if (t?.type === "checkbox" && t.checked) burst(t.parentElement ?? t);
    };
    const onClick = (e: MouseEvent) => {
      const t = (e.target as HTMLElement | null)?.closest('[role="checkbox"], [role="switch"], .chk');
      if (t) requestAnimationFrame(() => (t.getAttribute("aria-checked") === "true" || t.classList.contains("on")) && burst(t));
    };
    document.addEventListener("change", onChange, true);
    document.addEventListener("click", onClick, true);
    cleanups.push(() => (document.removeEventListener("change", onChange, true), document.removeEventListener("click", onClick, true)));

    // ── Animated lists: every list container, including ones that appear later ──
    const done = new WeakSet<Element>();
    const wire = () => {
      for (const el of document.querySelectorAll<HTMLElement>(LISTS)) {
        if (done.has(el)) continue;
        done.add(el);
        autoAnimate(el, (node, action, oldCoords, newCoords) => {
          if (reduce()) return new KeyframeEffect(node, [], { duration: 0 });
          let frames: Keyframe[];
          if (action === "add") frames = [{ opacity: 0, transform: "translateY(8px) scale(.98)" }, { opacity: 1, transform: "none" }];
          else if (action === "remove") frames = [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateX(-12px) scale(.97)" }];
          else {
            const dx = (oldCoords?.left ?? 0) - (newCoords?.left ?? 0);
            const dy = (oldCoords?.top ?? 0) - (newCoords?.top ?? 0);
            frames = [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }];
          }
          return new KeyframeEffect(node, frames, { duration: 280, easing: "cubic-bezier(.32,.72,0,1)" });
        });
      }
    };
    // Wait until React has hydrated the page: auto-animate adds an inline style that would not match the server HTML.
    const boot = setTimeout(wire, 1200);
    cleanups.push(() => clearTimeout(boot));
    let pending = 0;
    const mo = new MutationObserver(() => {
      if (!pending) pending = requestAnimationFrame(() => {
        pending = 0;
        if (document.readyState === "complete") wire();
      });
    });
    mo.observe(document.body, { childList: true, subtree: true });
    cleanups.push(() => (mo.disconnect(), cancelAnimationFrame(pending)));

    return () => cleanups.forEach((c) => c());
  }, []);
  return null;
}
