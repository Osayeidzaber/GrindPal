"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Page wipe: a full-screen sheet in the brand gradient sweeps over the page, we navigate underneath it,
 * and the next page sweeps it away (<WipeReveal/>). Feels like being carried to the next room.
 */
const KEY = "gp-wipe";

function Sheet({ phase }: { phase: "in" | "out" }) {
  return (
    <div className={`gp-wipe gp-wipe-${phase}`} aria-hidden>
      <div className="gp-wipe-sheet" />
      <div className="gp-wipe-mark">Grind<b>Pal</b></div>
    </div>
  );
}

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("gp-reduce");

/** Cover the page with the wipe sheet, then run `go` underneath it. Instant (no sheet) with reduced motion. */
export function startWipe(go: () => void) {
  if (reduced()) return go();
  try {
    sessionStorage.setItem(KEY, "1");
  } catch {}
  const sheet = document.createElement("div");
  sheet.className = "gp-wipe gp-wipe-in";
  sheet.setAttribute("aria-hidden", "true");
  sheet.innerHTML = '<div class="gp-wipe-sheet"></div><div class="gp-wipe-mark">Grind<b>Pal</b></div>';
  document.body.append(sheet);
  setTimeout(go, 520);
  setTimeout(() => sheet.remove(), 1500); // the next page's reveal sweeps over it first
}

export function WipeLink({ href, children, className, style }: { href: string; children: ReactNode; className?: string; style?: React.CSSProperties }) {
  const router = useRouter();
  const go = (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return; // new tab / window works as normal
    e.preventDefault();
    router.prefetch(href);
    startWipe(() => router.push(href));
  };
  return <a href={href} className={className} style={style} onClick={go}>{children}</a>;
}

/** Put on pages a wipe can land on: if we arrived through one, sweep the sheet away. */
export function WipeReveal() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const f = requestAnimationFrame(() => {
      try {
        if (sessionStorage.getItem(KEY)) {
          sessionStorage.removeItem(KEY);
          setOn(true);
          setTimeout(() => setOn(false), 900);
        }
      } catch {}
    });
    return () => cancelAnimationFrame(f);
  }, []);
  return on ? createPortal(<Sheet phase="out" />, document.body) : null;
}
