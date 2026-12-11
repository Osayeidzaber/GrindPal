"use client";
import { useReducedMotion } from "@/components/gp/reduce-motion";
// Adapted from Cult UI "CopyButton" (https://www.cult-ui.com, MIT): our .gp-btn, Hugeicons instead of lucide, visible label.
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Copy01Icon, Tick02Icon } from "@hugeicons/core-free-icons";

async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    // Older Safari / denied permission: the textarea fallback still works there.
    const t = document.createElement("textarea");
    t.value = value;
    t.setAttribute("readonly", "");
    t.style.cssText = "position:fixed;opacity:0;pointer-events:none";
    document.body.appendChild(t);
    t.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {}
    t.remove();
    return ok;
  }
}

export function CopyButton({ value, label = "Copy", onFail }: { value: string; label?: string; onFail?: () => void }) {
  const [copied, setCopied] = useState(false);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);
  const m = reduce
    ? { initial: false as const, transition: { duration: 0 } }
    : { initial: { opacity: 0, scale: 0.25, filter: "blur(4px)" }, animate: { opacity: 1, scale: 1, filter: "blur(0px)" }, exit: { opacity: 0, scale: 0.25, filter: "blur(4px)" }, transition: { type: "spring" as const, duration: 0.3, bounce: 0 } };
  return (
    <button type="button" className="gp-btn" data-copied={copied || undefined} onClick={async () => ((await copyText(value)) ? setCopied(true) : onFail?.())}>
      <span aria-hidden style={{ position: "relative", width: 18, height: 18, display: "inline-grid", placeItems: "center" }}>
        <AnimatePresence initial={false} mode="sync">
          <motion.span key={copied ? "y" : "n"} style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: copied ? "var(--mint)" : undefined }} {...m}>
            <HugeiconsIcon icon={copied ? Tick02Icon : Copy01Icon} size={18} strokeWidth={2} />
          </motion.span>
        </AnimatePresence>
      </span>
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </button>
  );
}
