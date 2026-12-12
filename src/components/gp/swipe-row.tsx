"use client";
import { useRef, useState, type ReactNode } from "react";
import { haptic } from "./haptic";

/**
 * Phone swipe actions on a row. Swipe left: the action behind the row is revealed in proportion to the swipe;
 * past the line it fires (callers give undo through a toast). Swipe right: the optional `right` action (e.g. Done).
 * Touch only: mouse and keyboard keep the row's own buttons, so nothing is swipe-only.
 */
export function SwipeRow({ children, left, right }: { children: ReactNode; left?: { label: string; onFire: () => void }; right?: { label: string; onFire: () => void } }) {
  const [dx, setDx] = useState(0);
  const [settling, setSettling] = useState(false);
  const start = useRef<{ x: number; y: number; lock: "x" | "y" | null } | null>(null);
  const LINE = 96;
  const end = () => {
    const d = dx;
    start.current = null;
    setSettling(true);
    const hit = d <= -LINE ? left : d >= LINE ? right : undefined;
    if (hit) {
      haptic(d < 0 ? "snap" : "success");
      hit.onFire();
    }
    setDx(0);
  };
  return (
    <div className="gp-swipe" data-dir={dx < 0 ? "l" : dx > 0 ? "r" : undefined}>
      {right && <span className="gp-swipe-act r" aria-hidden style={{ opacity: Math.min(1, dx / LINE) }}>{right.label}</span>}
      {left && <span className="gp-swipe-act l" aria-hidden style={{ opacity: Math.min(1, -dx / LINE) }}>{left.label}</span>}
      <div
        className="gp-swipe-body"
        data-settling={settling || undefined}
        style={{ transform: dx ? `translateX(${dx}px)` : undefined }}
        onTransitionEnd={() => setSettling(false)}
        onTouchStart={(e) => {
          const t = e.touches[0];
          start.current = { x: t.clientX, y: t.clientY, lock: null };
          setSettling(false);
        }}
        onTouchMove={(e) => {
          const s = start.current;
          if (!s) return;
          const t = e.touches[0];
          const mx = t.clientX - s.x, my = t.clientY - s.y;
          if (!s.lock) s.lock = Math.abs(mx) > Math.abs(my) + 4 ? "x" : Math.abs(my) > 8 ? "y" : null;
          if (s.lock !== "x") return;
          let d = mx;
          if ((d < 0 && !left) || (d > 0 && !right)) d = 0;
          // resist past the line, like iOS
          if (Math.abs(d) > LINE) d = Math.sign(d) * (LINE + (Math.abs(d) - LINE) * 0.3);
          setDx(d);
        }}
        onTouchEnd={end}
        onTouchCancel={end}
        data-noswipe
      >
        {children}
      </div>
    </div>
  );
}
