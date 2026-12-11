"use client";
import { useReducedMotion } from "@/components/gp/reduce-motion";
// Adapted from Cult UI "Popover" (https://www.cult-ui.com, MIT): a small floating panel that grows out of its trigger.
// Our tokens; Escape and click-outside close; focus goes in on open and back to the trigger on close.
import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { Sheet, usePhone } from "@/components/gp/sheet";

const Ctx = createContext<{ open: boolean; setOpen: (v: boolean) => void; uid: string }>({ open: false, setOpen: () => {}, uid: "" });
export const usePopover = () => useContext(Ctx);

/** With `sheet` (its title), phones get a bottom sheet instead of the floating panel. */
export function Popover({ label, children, align = "right", sheet }: { label: ReactNode; children: ReactNode; align?: "left" | "right"; sheet?: string }) {
  const [open, setOpen] = useState(false);
  const uid = useId();
  const box = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const reduce = useReducedMotion();
  const phone = usePhone();
  const asSheet = !!sheet && phone;
  useEffect(() => {
    if (!open || asSheet) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && (setOpen(false), trigger.current?.focus());
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    requestAnimationFrame(() => box.current?.querySelector<HTMLElement>("input,textarea,select,button:not(.pv-trigger)")?.focus());
    return () => (document.removeEventListener("pointerdown", away), document.removeEventListener("keydown", esc));
  }, [open, asSheet]);
  if (asSheet)
    return (
      <Ctx.Provider value={{ open, setOpen, uid }}>
        <button type="button" className="gp-btn pv-trigger" aria-expanded={open} onClick={() => setOpen(true)}>{label}</button>
        <Sheet open={open} onOpenChange={setOpen} title={sheet}>{children}</Sheet>
      </Ctx.Provider>
    );
  return (
    <Ctx.Provider value={{ open, setOpen, uid }}>
      <MotionConfig transition={reduce ? { duration: 0 } : { type: "spring", bounce: 0.1, duration: 0.4 }}>
        <div ref={box} className="pv">
          <button ref={trigger} type="button" className="gp-btn pv-trigger" aria-expanded={open} aria-controls={uid} onClick={() => setOpen(!open)}>
            {label}
          </button>
          <AnimatePresence>
            {open && (
              <motion.div id={uid} role="dialog" className="pv-panel" data-align={align}
                initial={{ opacity: 0, scale: 0.6, filter: "blur(4px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} exit={{ opacity: 0, scale: 0.6, filter: "blur(4px)" }}
                style={{ borderRadius: 16, transformOrigin: align === "right" ? "top right" : "top left" }}>
                {children}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </MotionConfig>
    </Ctx.Provider>
  );
}
