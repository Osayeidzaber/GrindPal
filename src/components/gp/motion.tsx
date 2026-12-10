"use client";
import { RollingNumber } from "@/components/cult/rolling-number";
// Small motion pieces in the spirit of React Bits (reactbits.dev), written here with no extra dependencies.
import type { ReactNode, PointerEvent } from "react";

const reduced = () => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Animated number (spring roll). Kept as CountUp so every existing caller gets the Cult UI RollingNumber. */
export function CountUp({ value, format = String }: { value: number; format?: (n: number) => string }) {
  return <RollingNumber value={value} format={format} />;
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
