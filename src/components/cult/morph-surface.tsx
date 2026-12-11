"use client";
import { useReducedMotion } from "@/components/gp/reduce-motion";
// Adapted from Cult UI "MorphSurface" (https://www.cult-ui.com, MIT): a pill that morphs into a small form.
// Our tokens, a real submit button (not just ⌘Enter), Escape/click-outside close, errors kept in the box.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";

export function MorphSurface({ label, placeholder, submitLabel = "Add", icon, onSubmit }: {
  label: string; placeholder: string; submitLabel?: string; icon?: ReactNode; onSubmit: (text: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const reduce = useReducedMotion();
  const spring = reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 550, damping: 45, mass: 0.7 };

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => input.current?.focus(), 50);
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", away);
    return () => (clearTimeout(t), document.removeEventListener("pointerdown", away));
  }, [open]);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(false), 1500);
    return () => clearTimeout(t);
  }, [done]);

  const send = async () => {
    if (!text.trim() || busy) return;
    setBusy(true);
    setErr(null);
    try {
      await onSubmit(text.trim());
      setText("");
      setOpen(false);
      setDone(true);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.div ref={box} className="ms" data-open={open || undefined} layout transition={spring} style={{ borderRadius: open ? 18 : 999 }}>
      <AnimatePresence mode="popLayout" initial={false}>
        {open ? (
          <motion.form key="f" className="ms-form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={spring}
            onSubmit={(e) => (e.preventDefault(), send())}>
            <label className="ms-label"><motion.i layoutId="ms-dot" className="ms-dot" transition={spring} />{label}</label>
            <textarea ref={input} className="gp-input ms-text" rows={2} maxLength={200} placeholder={placeholder} value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
            {err && <span role="alert" className="ms-err">{err}</span>}
            <div className="ms-actions">
              <button type="button" className="gp-btn" onClick={() => setOpen(false)}>Cancel</button>
              <button className="gp-btn gp-primary" disabled={busy || !text.trim()}>{busy ? "Adding…" : submitLabel}</button>
            </div>
          </motion.form>
        ) : (
          <motion.button key="b" type="button" className="ms-trigger" aria-expanded={false} onClick={() => setOpen(true)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={spring}>
            <motion.i layoutId="ms-dot" className="ms-dot" data-done={done || undefined} transition={spring}>{done ? "✓" : null}</motion.i>
            {icon}<span>{done ? "Added" : label}</span>
          </motion.button>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
