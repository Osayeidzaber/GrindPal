"use client";
import { useReducedMotion } from "@/components/gp/reduce-motion";
// Adapted from Cult UI "TextAnimate" (https://www.cult-ui.com, MIT), "calmInUp": words rise in one after another.
import { motion } from "motion/react";

export function TextAnimate({ text, className, delay = 0 }: { text: string; className?: string; delay?: number }) {
  const reduce = useReducedMotion();
  if (reduce) return <span className={className}>{text}</span>;
  return (
    <motion.span className={className} aria-label={text} initial="hidden" animate="visible" variants={{ visible: { transition: { staggerChildren: 0.06, delayChildren: delay } } }}>
      {text.split(" ").map((w, i) => (
        <span key={i} aria-hidden style={{ display: "inline-block", overflow: "hidden", verticalAlign: "bottom", marginRight: "0.25em" }}>
          <motion.span style={{ display: "inline-block" }} variants={{ hidden: { y: "110%" }, visible: { y: 0, transition: { duration: 0.6, ease: [0.125, 0.92, 0.69, 0.975] } } }}>{w}</motion.span>
        </span>
      ))}
    </motion.span>
  );
}
