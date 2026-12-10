"use client";
// Small motion pieces in the spirit of React Bits (reactbits.dev), written here with no extra dependencies.
import { useEffect, useRef, useState, type ReactNode, type PointerEvent } from "react";

const reduced = () => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Counts from the previous value to `value` (ease-out), so stats feel alive without jumping layout. */
export function CountUp({ value, format = String, ms = 900 }: { value: number; format?: (n: number) => string; ms?: number }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const start = from.current;
    if (reduced() || start === value) {
      from.current = value;
      const id = requestAnimationFrame(() => setShown(value));
      return () => cancelAnimationFrame(id);
    }
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      const v = Math.round(start + (value - start) * (1 - (1 - p) ** 3));
      setShown(v);
      if (p < 1) raf = requestAnimationFrame(step);
      else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return <>{format(shown)}</>;
}

/** Tile whose border and background light up softly under the cursor. */
export function SpotlightTile({ children, className = "", style }: { children: ReactNode; className?: string; style?: React.CSSProperties }) {
  const move = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
  };
  return (
    <article className={`gp-tile gp-spot ${className}`} style={style} onPointerMove={move}>
      {children}
    </article>
  );
}

/** Fires a short burst of lines from a point: use it for "done" moments. */
export function useSpark() {
  return (el: HTMLElement | null, color = "var(--mint)") => {
    if (!el || reduced()) return;
    const host = document.createElement("span");
    host.className = "gp-spark";
    host.style.color = color;
    for (let i = 0; i < 8; i++) {
      const s = document.createElement("i");
      s.style.setProperty("--a", `${i * 45}deg`);
      host.appendChild(s);
    }
    el.appendChild(host);
    setTimeout(() => host.remove(), 600);
  };
}
