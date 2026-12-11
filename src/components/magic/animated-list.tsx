"use client";
import { useReducedMotion } from "@/components/gp/reduce-motion";
// Adapted from Magic UI "AnimatedList" (https://magicui.design, MIT): items pop in one by one, then stay.
import { Children, useEffect, useMemo, useState, type ReactNode, type ReactElement } from "react";
import { AnimatePresence, motion } from "motion/react";

export function AnimatedList({ children, delay = 160, className }: { children: ReactNode; delay?: number; className?: string }) {
  const items = useMemo(() => Children.toArray(children), [children]);
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(1);
  useEffect(() => {
    if (reduce || shown >= items.length) return;
    const t = setTimeout(() => setShown((n) => n + 1), delay);
    return () => clearTimeout(t);
  }, [shown, items.length, delay, reduce]);
  const visible = reduce ? items : items.slice(0, Math.max(shown, 1));
  return (
    <div className={className}>
      <AnimatePresence initial={!reduce}>
        {visible.map((item) => (
          <motion.div key={(item as ReactElement).key} layout initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1, originY: 0 }} exit={{ scale: 0.8, opacity: 0 }} transition={{ type: "spring", stiffness: 350, damping: 40 }}>
            {item}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
