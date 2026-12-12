"use client";
import { useEffect, useRef, useState } from "react";
import { haptic } from "./haptic";

/**
 * Phone pull-to-refresh: at the very top of the page, drag down; the indicator follows the finger
 * (resisting, like iOS) and past the line it refreshes. Touch only, so desktop is untouched.
 */
export function PullRefresh({ onRefresh }: { onRefresh: () => void | Promise<void> }) {
  const [pull, setPull] = useState(0);
  const [busy, setBusy] = useState(false);
  const y0 = useRef(-1);
  const cb = useRef(onRefresh);
  useEffect(() => {
    cb.current = onRefresh;
  });
  useEffect(() => {
    const LINE = 72;
    let d = 0;
    const start = (e: TouchEvent) => {
      y0.current = window.scrollY <= 0 && !document.documentElement.hasAttribute("data-menu") ? e.touches[0].clientY : -1;
    };
    const move = (e: TouchEvent) => {
      if (y0.current < 0) return;
      const dy = e.touches[0].clientY - y0.current;
      d = dy > 0 ? Math.min(110, dy * 0.45) : 0;
      setPull(d);
    };
    const end = async () => {
      if (y0.current < 0) return;
      y0.current = -1;
      if (d >= LINE) {
        haptic("snap");
        setBusy(true);
        setPull(LINE);
        try {
          await cb.current();
        } finally {
          setTimeout(() => (setBusy(false), setPull(0)), 500);
        }
      } else setPull(0);
      d = 0;
    };
    window.addEventListener("touchstart", start, { passive: true });
    window.addEventListener("touchmove", move, { passive: true });
    window.addEventListener("touchend", end);
    return () => {
      window.removeEventListener("touchstart", start);
      window.removeEventListener("touchmove", move);
      window.removeEventListener("touchend", end);
    };
  }, []);
  if (!pull && !busy) return null;
  return (
    <div className="gp-ptr" style={{ transform: `translateY(${pull - 40}px)` }} role="status" aria-live="polite">
      <span className="gp-ptr-ring" data-busy={busy || undefined} style={{ "--p": `${Math.min(1, pull / 72) * 100}%` } as React.CSSProperties} />
      <span className="sr-only">{busy ? "Refreshing" : "Pull to refresh"}</span>
    </div>
  );
}
