"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { pickTip } from "@/lib/pal-tips";
import { Pal } from "./pal";

const OFF = "gp_pal_tips";
const FIRST = 25_000, EVERY = 120_000, SHOW = 12_000;

/**
 * Pal walks along the bottom of the screen and now and then offers a small tip for the page you're on.
 * Rules only (src/lib/pal-tips.ts, 130+ tips). Tap Pal for another tip; "Hide tips" turns it off (Settings turns it back on).
 * Steps aside during a focus session, the tour, and under reduced motion it stands still.
 */
export function PalWalker() {
  const path = usePathname();
  const [off, setOff] = useState(true);
  const [tip, setTip] = useState<string | null>(null);
  const [x, setX] = useState(8);
  const last = useRef<string | undefined>(undefined);

  useEffect(() => {
    const t = setTimeout(() => setOff(localStorage.getItem(OFF) === "off"), 0);
    const sync = () => setOff(localStorage.getItem(OFF) === "off");
    window.addEventListener("gp-pal-tips", sync);
    return () => (clearTimeout(t), window.removeEventListener("gp-pal-tips", sync));
  }, []);

  const say = () => {
    const t = pickTip(path, new Date().getHours(), last.current);
    last.current = t;
    setTip(t);
    setX(4 + Math.random() * 28); // wander to a new spot along the bottom-left third
  };

  useEffect(() => {
    if (off) return;
    let hide: ReturnType<typeof setTimeout>;
    const show = () => {
      if (document.hidden || document.documentElement.hasAttribute("data-focusing")) return;
      say();
      clearTimeout(hide);
      hide = setTimeout(() => setTip(null), SHOW);
    };
    const first = setTimeout(show, FIRST);
    const every = setInterval(show, EVERY);
    return () => (clearTimeout(first), clearInterval(every), clearTimeout(hide));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [off, path]);

  if (off) return null;
  return (
    <div className="pw" style={{ "--pw-x": `${x}vw` } as React.CSSProperties} data-talk={tip ? "" : undefined}>
      {tip && (
        <div className="pw-say" role="status">
          <p>{tip}</p>
          <div className="pw-acts">
            <button type="button" onClick={say}>Another tip</button>
            <button type="button" onClick={() => setTip(null)}>Thanks</button>
            <button type="button" onClick={() => (localStorage.setItem(OFF, "off"), setOff(true))}>Hide tips</button>
          </div>
        </div>
      )}
      <button type="button" className="pw-pal" aria-label={tip ? "Pal: another tip" : "Pal: show a tip"} onClick={say}>
        <Pal state={tip ? "idle" : "sleepy"} size={52} />
      </button>
    </div>
  );
}
