"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { haptic } from "./haptic";
import { useReducedMotion } from "./reduce-motion";

/**
 * Hold to confirm, for destructive actions (delete account, clear data, remove a subject).
 * Press and hold: a fill grows under the thumb; release early and it drains back and nothing happens.
 * Keyboard: hold Enter or Space. Reduced motion: no fill animation, a second press confirms instead.
 */
export function HoldButton({ onConfirm, children, ms = 1200, className = "gp-btn gp-danger", disabled, hint = "Hold to confirm" }: { onConfirm: () => void; children: ReactNode; ms?: number; className?: string; disabled?: boolean; hint?: string }) {
  const reduce = useReducedMotion();
  const [holding, setHolding] = useState(false);
  const [armed, setArmed] = useState(false); // reduced-motion path: first press arms, second confirms
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const start = () => {
    if (disabled || reduce) return;
    setHolding(true);
    haptic("tap");
    timer.current = setTimeout(() => {
      setHolding(false);
      haptic("success");
      onConfirm();
    }, ms);
  };
  const stop = () => {
    clearTimeout(timer.current);
    setHolding(false);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button
      type="button"
      className={`${className} gp-hold`}
      data-holding={holding || undefined}
      style={{ "--hold": `${ms}ms` } as React.CSSProperties}
      disabled={disabled}
      title={reduce ? "Press twice to confirm" : hint}
      onPointerDown={(e) => e.button === 0 && start()}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && !e.repeat && (e.preventDefault(), start())}
      onKeyUp={(e) => (e.key === "Enter" || e.key === " ") && stop()}
      onClick={() => {
        if (!reduce) return;
        if (armed) {
          setArmed(false);
          onConfirm();
        } else setArmed(true);
      }}
    >
      <span aria-hidden className="gp-hold-fill" />
      <span className="gp-hold-label">{reduce && armed ? "Press again to confirm" : children}</span>
      {!reduce && <span className="gp-hold-hint" aria-hidden>{holding ? "Keep holding…" : hint}</span>}
    </button>
  );
}
