"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { pickTip } from "@/lib/pal-tips";
import { Pal } from "./pal";

const OFF = "gp_pal_tips";
const COUNT = "gp_pal_tips_day"; // "YYYY-MM-DD:n", tips Pal offered by itself today
const FIRST = 60_000; // first tip a minute after arriving
const EVERY = 300_000; // then at most every 5 minutes
const PER_DAY = 4; // and no more than 4 unprompted tips a day
const SHOW = 10_000; // a tip stays 10 s (paused while hovered or focused)
const QUIET = 8_000; // never interrupt: wait until 8 s after the last scroll, click or key

/**
 * Pal's corner: Pal sits in one fixed spot (bottom-left; above the tab bar on phones) and now and then offers a
 * small tip for the page you're on (130+ written tips, src/lib/pal-tips.ts; rules, no AI). Tap Pal for a tip any time.
 * Gentle by design: never while you type, scroll, focus, or have a dialog open; a few a day at most; Esc closes.
 */
export function PalWalker() {
  const path = usePathname();
  const [off, setOff] = useState(true);
  const [tip, setTip] = useState<string | null>(null);
  const last = useRef<string | undefined>(undefined);
  const lastInput = useRef(0);
  const hold = useRef(false);
  const hideT = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    const sync = () => setOff(localStorage.getItem(OFF) === "off");
    const t = setTimeout(sync, 0);
    window.addEventListener("gp-pal-tips", sync);
    const mark = () => { lastInput.current = Date.now(); };
    const opts = { passive: true, capture: true } as const;
    for (const e of ["pointerdown", "keydown", "wheel", "touchmove"]) window.addEventListener(e, mark, opts);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setTip(null);
    window.addEventListener("keydown", esc);
    return () => {
      clearTimeout(t);
      window.removeEventListener("gp-pal-tips", sync);
      for (const e of ["pointerdown", "keydown", "wheel", "touchmove"]) window.removeEventListener(e, mark, opts);
      window.removeEventListener("keydown", esc);
    };
  }, []);

  const scheduleHide = () => {
    clearTimeout(hideT.current);
    hideT.current = setTimeout(() => (hold.current ? scheduleHide() : setTip(null)), SHOW);
  };
  const say = () => {
    const t = pickTip(path, new Date().getHours(), last.current);
    last.current = t;
    setTip(t);
    scheduleHide();
  };

  // Unprompted tips: only when the student is idle on the page, nothing else is on screen, and the daily cap allows.
  useEffect(() => {
    if (off) return;
    const busy = () => {
      const html = document.documentElement;
      const a = document.activeElement as HTMLElement | null;
      return document.hidden || html.hasAttribute("data-focusing") || !!document.querySelector('[aria-modal="true"], [role="dialog"][open], dialog[open]')
        || !!a?.closest("input, textarea, select, [contenteditable='true']") || Date.now() - lastInput.current < QUIET;
    };
    const tryShow = () => {
      if (busy()) return;
      const today = new Date().toLocaleDateString("en-CA"); // local date, not UTC
      const [d, n] = (localStorage.getItem(COUNT) ?? "").split(":");
      const used = d === today ? Number(n) || 0 : 0;
      if (used >= PER_DAY) return;
      localStorage.setItem(COUNT, `${today}:${used + 1}`);
      say();
    };
    const first = setTimeout(tryShow, FIRST);
    const every = setInterval(tryShow, EVERY);
    return () => (clearTimeout(first), clearInterval(every));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [off, path]);

  // A tip belongs to its page: leaving the page closes it.
  useEffect(() => {
    const t = setTimeout(() => setTip(null), 0);
    return () => clearTimeout(t);
  }, [path]);
  useEffect(() => () => clearTimeout(hideT.current), []);

  if (off) return null;
  return (
    <aside className="pw" aria-label="Pal's tips" data-talk={tip ? "" : undefined}
      onPointerEnter={() => (hold.current = true)} onPointerLeave={() => (hold.current = false)}
      onFocus={() => (hold.current = true)} onBlur={() => (hold.current = false)}>
      {tip && (
        <div className="pw-say" role="status" aria-live="polite">
          <p>{tip}</p>
          <div className="pw-acts">
            <button type="button" onClick={say}>Another</button>
            <button type="button" onClick={() => setTip(null)}>Thanks</button>
            <button type="button" onClick={() => (localStorage.setItem(OFF, "off"), setOff(true))}>Turn off tips</button>
          </div>
        </div>
      )}
      <button type="button" className="pw-pal" aria-label={tip ? "Pal: another tip" : "Pal: show a study tip"} aria-expanded={!!tip} onClick={() => (tip ? setTip(null) : say())}>
        <Pal state={tip ? "talking" : "idle"} size={48} />
      </button>
    </aside>
  );
}
