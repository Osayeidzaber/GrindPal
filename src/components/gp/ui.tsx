"use client";
import { TextAnimate } from "@/components/cult/text-animate";
import RubberSegment from "@/components/rb/RubberSegment";
import { startTransition, useLayoutEffect, useRef, useState, ViewTransition, type ReactNode } from "react";

/** Moves a white pill under the selected child, so it slides (and can change course mid-move). */
export function useSlidingPill(selector: string, deps: unknown[]) {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ left: number; width: number } | null>(null);
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    // Re-measure whenever the bar or its items change size (scroll-shrink, fonts, rotation),
    // so the pill never sits under the wrong item.
    const measure = () => {
      const el = root.querySelector<HTMLElement>(selector);
      setBox((prev) => {
        const next = el ? { left: el.offsetLeft, width: el.offsetWidth } : null;
        return prev && next && prev.left === next.left && prev.width === next.width ? prev : next;
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    root.querySelectorAll(":scope > a, :scope > button").forEach((n) => ro.observe(n));
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return { ref, pill: box ? <span aria-hidden className="gp-pill-bg" style={box} /> : null };
}

/** Segmented control: React Bits RubberSegment (stretchy, draggable thumb) themed to GrindPal. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  size = "md",
  className,
}: {
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (v: T) => void;
  label: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  return (
    <RubberSegment
      aria-label={label}
      size={size}
      className={`gp-segx${className ? ` ${className}` : ""}`}
      items={options.map((o) => ({ value: o.value, label: o.label }))}
      value={value}
      onChange={(v) => startTransition(() => onChange(v as T))}
      draggable
      equalSlots={false} // size each tab to its label: equal slots made long labels spill into their neighbours
    />
  );
}

export const Skeleton = ({ h = 56, w = "100%" }: { h?: number; w?: number | string }) => <div className="gp-skel" style={{ height: h, width: w }} />;

export function Rows({ n = 3, h = 56 }: { n?: number; h?: number }) {
  return (
    <div className="gp-stack" aria-busy="true" aria-label="Loading">
      {Array.from({ length: n }, (_, i) => (
        <Skeleton key={i} h={h} />
      ))}
    </div>
  );
}

export const ErrorNote = ({ children }: { children: ReactNode }) => (children ? <p role="alert" className="gp-error"><b>Needs attention:</b> {children}</p> : null);

export function Ring({ percent, size = 120, stroke = 12, color = "var(--mint)", children }: { percent: number; size?: number; stroke?: number; color?: string; children?: ReactNode }) {
  const p = Math.max(0, Math.min(100, percent));
  return (
    <div style={{ width: size, height: size, borderRadius: "50%", background: `conic-gradient(${color} 0 ${p}%, var(--raised) ${p}% 100%)`, display: "grid", placeItems: "center", flex: "none", transition: "background .4s" }}>
      <div style={{ width: size - stroke * 2, height: size - stroke * 2, borderRadius: "50%", background: "var(--surface)", display: "grid", placeItems: "center", textAlign: "center" }}>{children}</div>
    </div>
  );
}

export const Dot = ({ color }: { color?: string | null }) => <span className="gp-dot" style={{ background: color ?? "var(--dim)" }} />;

export function Bar({ percent, color = "var(--mint)" }: { percent: number; color?: string }) {
  return (
    <div className="gp-bar" role="progressbar" aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100}>
      <div style={{ width: `${Math.max(0, Math.min(100, percent))}%`, background: color }} />
    </div>
  );
}

export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <header className="gp-pagehead">
      <div className="gp-stack" style={{ gap: 4 }}>
        <h1 style={{ fontSize: 30 }}><TextAnimate key={title} text={title} /></h1>
        {sub && <p className="gp-dim" style={{ maxWidth: "62ch", lineHeight: 1.45 }}>{sub}</p>}
      </div>
      {children}
    </header>
  );
}

/** Crossfades content when `k` changes (tabs inside a page). Pair with Segmented, which switches inside a transition. */
export const Swap = ({ k, children }: { k: string; children: ReactNode }) => (
  <ViewTransition key={k} enter="gp-swap" exit="gp-swap" default="none">
    <div>{children}</div>
  </ViewTransition>
);

/** AI or slow work in progress: a label and skeleton lines shaped like the answer that's coming (no spinners). */
export function Pending({ label, lines = 3, h = 48 }: { label: string; lines?: number; h?: number }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="gp-stack" style={{ gap: 8 }}>
      <span className="sm dm">{label}</span>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} h={h} w={i === lines - 1 ? "72%" : "100%"} />
      ))}
    </div>
  );
}
