"use client";
import { useId, useState } from "react";

export type WhyMethod = "rules" | "ai";

/** "Why this?": one tap shows how Pal decided (rules or AI), the steps it took, and where it can be wrong. */
export function WhyThis({ method, steps, limits }: { method: WhyMethod; steps: string[]; limits?: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <span className="why">
      <button type="button" className="why-btn" aria-expanded={open} aria-controls={id} onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(!open); }}>
        Why this?
      </button>
      {open && (
        <span id={id} className="why-box" role="note">
          <span className={`why-tag ${method}`}>{method === "ai" ? "AI + rules" : "Rules only, no AI"}</span>
          <ol>{steps.filter(Boolean).map((s) => <li key={s}>{s}</li>)}</ol>
          {limits && <span className="why-lim"><b>Limits:</b> {limits}</span>}
        </span>
      )}
    </span>
  );
}
