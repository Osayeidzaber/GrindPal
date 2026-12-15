"use client";
import { useReducedMotion } from "@/components/gp/reduce-motion";
// Adapted from Cult UI "ExpandableScreen" (https://www.cult-ui.com, MIT): a button that morphs into a full-screen panel.
// Our tokens; locks page scroll, Escape closes, focus moves in and back.
import { useEffect, useId, useRef, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { createPortal } from "react-dom";
import { Sheet, usePhone } from "@/components/gp/sheet";

export function ExpandableScreen({ open, onOpenChange, trigger, title, children }: {
  open: boolean; onOpenChange: (v: boolean) => void; trigger: ReactNode; title: string; children: ReactNode;
}) {
  const id = useId();
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const phone = usePhone(); // phones get a bottom sheet instead
  const t = reduce ? { duration: 0 } : { type: "spring" as const, bounce: 0.08, duration: 0.45 };
  useEffect(() => {
    if (!open || phone) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onOpenChange(false);
    document.addEventListener("keydown", esc);
    const f = setTimeout(() => panel.current?.querySelector<HTMLElement>("input,textarea,button")?.focus(), 120);
    const b = btn.current;
    return () => { document.body.style.overflow = prev; document.removeEventListener("keydown", esc); clearTimeout(f); b?.focus(); };
  }, [open, onOpenChange, phone]);
  if (phone)
    return (
      <>
        <button type="button" className="gp-btn" style={{ borderRadius: 12 }} onClick={() => onOpenChange(true)}>{trigger}</button>
        <Sheet open={open} onOpenChange={onOpenChange} title={title}>{children}</Sheet>
      </>
    );
  return (
    <>
      <AnimatePresence initial={false}>
        {!open && (
          <motion.button ref={btn} layoutId={`xs-${id}`} type="button" className="gp-btn" style={{ borderRadius: 12 }} onClick={() => onOpenChange(true)} transition={t}>
            {trigger}
          </motion.button>
        )}
      </AnimatePresence>
      {/* Portalled into the app root (where the colour tokens live): a transformed or clipped card around the trigger would otherwise trap the fixed panel inside it. */}
      {open && createPortal(<AnimatePresence>
        {open && (
          <motion.div layoutId={`xs-${id}`} ref={panel} role="dialog" aria-modal aria-label={title} className="xs-panel" style={{ borderRadius: 24 }} transition={t}>
            <motion.div className="xs-inner" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0, transition: { delay: reduce ? 0 : 0.15 } }} exit={{ opacity: 0 }}>
              <header className="xs-head">
                <h2 className="gp-display" style={{ fontSize: 28 }}>{title}</h2>
                <button type="button" className="gp-btn" aria-label="Close" onClick={() => onOpenChange(false)}>✕</button>
              </header>
              {children}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>, document.querySelector(".gp") ?? document.body)}
    </>
  );
}
