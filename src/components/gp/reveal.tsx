"use client";
import { motion, type Variants } from "motion/react";
import type { ReactNode } from "react";

// Entrance for a page's blocks: each rises 10px and fades in, 40ms apart, on one shared spring.
// Respects reduce-motion through the shell's <MotionConfig>.
const parent: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.04, delayChildren: 0.02 } } };
const child: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 380, damping: 34, mass: 0.8 } },
};

export function Reveal({ children, className, style }: { children: ReactNode; className?: string; style?: React.CSSProperties }) {
  return (
    <motion.div className={className} style={style} variants={parent} initial="hidden" animate="show">
      {children}
    </motion.div>
  );
}

export function RevealItem({ children, className, style, as = "div" }: { children: ReactNode; className?: string; style?: React.CSSProperties; as?: "div" | "section" | "li" }) {
  const C = as === "section" ? motion.section : as === "li" ? motion.li : motion.div;
  return <C className={className} style={style} variants={child}>{children}</C>;
}
