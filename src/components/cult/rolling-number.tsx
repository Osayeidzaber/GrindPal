"use client";
import { useReducedMotion } from "@/components/gp/reduce-motion";
// Adapted from Cult UI "RollingNumber" (https://www.cult-ui.com, MIT). Added: honours reduced motion; first value shows as-is, only changes roll.
import { useEffect } from "react";
import { motion, useSpring, useTransform } from "motion/react";

export function RollingNumber({
  value,
  format = (n) => n.toLocaleString(),
  precision = 0,
  mass = 0.8,
  stiffness = 75,
  damping = 15,
}: {
  value: number;
  format?: (n: number) => string;
  precision?: number;
  mass?: number;
  stiffness?: number;
  damping?: number;
}) {
  const reduce = useReducedMotion() || (typeof document !== "undefined" && document.documentElement.classList.contains("gp-reduce"));
  const spring = useSpring(value, { mass, stiffness, damping });
  const display = useTransform(spring, (n) => format(Number(n.toFixed(precision))));
  useEffect(() => {
    if (reduce) spring.jump(value);
    else spring.set(value);
  }, [spring, value, reduce]);
  return <motion.span style={{ fontVariantNumeric: "tabular-nums" }}>{display}</motion.span>;
}
