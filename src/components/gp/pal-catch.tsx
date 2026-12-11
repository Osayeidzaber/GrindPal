"use client";
import { useEffect, useRef, useState } from "react";
import { Pal, type PalState } from "./pal";

// 404 mini game: homework sheets marked 4 or 0 fall; Pal catches them in order (4 → 0 → 4) to rebuild the page.
// Mouse/touch: Pal follows the pointer. Keyboard: ← → (or A/D) move, Space/Enter starts and pauses.
type Sheet = { id: number; x: number; y: number; d: "4" | "0"; r: number };
const GOAL = ["4", "0", "4"] as const;
const PAL = 64, SW = 36, SH = 44;
const clamp = (v: number) => Math.min(1, Math.max(0, v));

export function PalCatch() {
  const box = useRef<HTMLDivElement>(null);
  const sim = useRef({ sheets: [] as Sheet[], x: 0.5, target: 0.5, keys: 0, next: 0, id: 0, elapsed: 0, last: 0, got: 0, found: 0, mood: "grind" as PalState, moodUntil: 0 });
  const [mode, setMode] = useState<"ready" | "play" | "paused">("ready");
  const [view, setView] = useState({ sheets: [] as Sheet[], x: 0.5, w: 360, got: 0, found: 0, mood: "sleepy" as PalState });
  const [say, setSay] = useState("");

  useEffect(() => {
    if (mode !== "play") return;
    const s = sim.current;
    let raf = 0;
    s.last = performance.now();
    const step = (now: number) => {
      const el = box.current;
      if (!el) return;
      const dt = Math.min(0.05, (now - s.last) / 1000);
      s.last = now;
      s.elapsed += dt;
      const w = el.clientWidth, h = el.clientHeight;
      if (s.keys) s.target = clamp(s.target + s.keys * dt * 1.3);
      s.x += (s.target - s.x) * Math.min(1, dt * 14);
      s.next -= dt;
      if (s.next <= 0) {
        s.next = Math.max(0.5, 1.1 - s.elapsed / 50);
        const need = GOAL[s.got];
        const d = Math.random() < 0.6 ? need : need === "4" ? "0" : "4";
        s.sheets.push({ id: s.id++, x: Math.random() * (w - SW), y: -SH, d, r: Math.random() * 24 - 12 });
      }
      const speed = 110 + Math.min(150, s.elapsed * 4);
      const palX = PAL / 2 + s.x * (w - PAL);
      s.sheets = s.sheets.filter((sh) => {
        sh.y += speed * dt;
        const inReach = sh.y + SH >= h - PAL + 10 && sh.y < h - 12 && Math.abs(sh.x + SW / 2 - palX) < PAL / 2 + SW / 2 - 10;
        if (inReach) {
          if (sh.d === GOAL[s.got]) {
            s.got += 1;
            if (s.got === GOAL.length) {
              s.got = 0;
              s.found += 1;
              [s.mood, s.moodUntil] = ["celebrate", now + 1200];
              setSay(`404 rebuilt. Pages found: ${s.found}.`);
            } else [s.mood, s.moodUntil] = ["proud", now + 450];
          } else {
            s.got = 0;
            [s.mood, s.moodUntil] = ["worried", now + 600];
          }
          return false;
        }
        return sh.y < h;
      });
      setView({ sheets: s.sheets.slice(), x: s.x, w, got: s.got, found: s.found, mood: now < s.moodUntil ? s.mood : "grind" });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    const hide = () => document.hidden && setMode("paused");
    document.addEventListener("visibilitychange", hide);
    return () => (cancelAnimationFrame(raf), document.removeEventListener("visibilitychange", hide));
  }, [mode]);

  const start = () => {
    setMode("play");
    box.current?.focus();
  };
  const aim = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    sim.current.target = clamp((e.clientX - r.left - PAL / 2) / (r.width - PAL));
  };
  const key = (e: React.KeyboardEvent, down: boolean) => {
    const dir = { ArrowLeft: -1, a: -1, ArrowRight: 1, d: 1 }[e.key];
    if (dir !== undefined) {
      e.preventDefault();
      if (down && !e.repeat) sim.current.target = clamp(sim.current.target + dir * 0.08); // a tap nudges, holding glides
      sim.current.keys = down ? dir : sim.current.keys === dir ? 0 : sim.current.keys;
    } else if (down && (e.key === " " || e.key === "Enter")) {
      e.preventDefault();
      if (mode === "play") setMode("paused");
      else start();
    }
  };
  const palX = PAL / 2 + view.x * (view.w - PAL);

  return (
    <div
      ref={box}
      className="pc"
      tabIndex={0}
      role="application"
      aria-label="Mini game: catch the 4 and 0 sheets in order to rebuild 404. Left and right arrows move, Space starts or pauses."
      onPointerDown={(e) => (aim(e), mode !== "play" && start())}
      onPointerMove={aim}
      onKeyDown={(e) => key(e, true)}
      onKeyUp={(e) => key(e, false)}
    >
      <div className="pc-goal" aria-hidden>
        {GOAL.map((d, i) => <b key={i} data-on={i < view.got || undefined}>{d}</b>)}
      </div>
      {view.found > 0 && <span className="pc-score">Pages found: {view.found}</span>}
      {view.sheets.map((sh) => (
        <span key={sh.id} className="pc-sheet" aria-hidden style={{ transform: `translate(${sh.x}px, ${sh.y}px) rotate(${sh.r}deg)` }}>{sh.d}</span>
      ))}
      <span className="pc-pal" aria-hidden style={{ transform: `translateX(${palX - PAL / 2}px)` }}>
        <Pal state={mode === "play" ? view.mood : "sleepy"} size={PAL} />
      </span>
      {mode !== "play" && (
        <div className="pc-start">
          <p>{mode === "paused" ? "Paused." : "Help Pal rebuild the page: catch 4, then 0, then 4."}</p>
          <button type="button" className="btn" onPointerDown={(e) => e.stopPropagation()} onClick={start}>{mode === "paused" ? "Keep playing" : "Play"}</button>
          <small><span className="pc-hint-fine">Move the mouse or use ← →</span><span className="pc-hint-touch">Drag or tap to move Pal</span></small>
        </div>
      )}
      <span className="sr-only" aria-live="polite">{say}</span>
    </div>
  );
}
