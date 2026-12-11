"use client";
import { useEffect, useState } from "react";

/**
 * Keep something on screen while it plays its way out. While `leaving` is true, CSS reverses its entrance
 * (it shrinks back into whatever opened it); after `ms` it unmounts.
 */
export function usePresence(open: boolean, ms = 200) {
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  useEffect(() => {
    if (open || !mounted) return;
    const t = setTimeout(() => setMounted(false), ms);
    return () => clearTimeout(t);
  }, [open, mounted, ms]);
  return { mounted: mounted || open, leaving: mounted && !open };
}
