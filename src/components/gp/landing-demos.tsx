"use client";

// Interactive "try it" demos for the landing page. All rules-based, no network, nothing saved.
// They reuse the real app pieces (WhatIf, companionSay, .wl-* bars) so the page shows the real product.

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import FlipCard from "@/components/rb/FlipCard";
import RubberSegment from "@/components/rb/RubberSegment";
import { companionSay, type Vibe } from "@/lib/game/companions";
import { Pal } from "./pal";
import { WhatIf } from "./what-if";

const SEG = {
  trackColor: "rgba(255, 255, 255, 0.07)",
  thumbColor: "#ffffff",
  textColor: "rgba(255, 255, 255, 0.72)",
  activeTextColor: "#15101b",
  radius: 999,
} as const;

/* ───────── Pal says it your way ───────── */

const VIBES: { value: Vibe; label: string }[] = [
  { value: "formal", label: "Formal" },
  { value: "fun", label: "Fun" },
  { value: "brainrot", label: "Brainrot" },
];

const SITUATIONS = [
  { key: "overdue", label: "3 overdue", opts: { overdue: 3, openTonight: 3, minutesToday: 0, streak: 2 } },
  { key: "streak", label: "7-day streak", opts: { overdue: 0, openTonight: 2, minutesToday: 25, streak: 7 } },
  { key: "clear", label: "All done", opts: { overdue: 0, openTonight: 0, minutesToday: 60, streak: 2 } },
  { key: "quiet", label: "Zero minutes", opts: { overdue: 0, openTonight: 2, minutesToday: 0, streak: 0 } },
] as const;

export function VibeDemo() {
  const [vibe, setVibe] = useState<Vibe>("fun");
  const [sit, setSit] = useState<(typeof SITUATIONS)[number]["key"]>("overdue");
  const [n, setN] = useState(0);
  const s = SITUATIONS.find((x) => x.key === sit)!;
  const say = companionSay({ vibe, nickname: "Sam", date: `demo-${n}`, focusSubject: null, ...s.opts });

  return (
    <div className="lp-vibe">
      <div className="lp-vibe-ctrl">
        <RubberSegment aria-label="Pal's vibe" size="sm" items={VIBES} value={vibe} onChange={(v) => setVibe(v as Vibe)} draggable {...SEG} />
        <div className="tp-chips" role="group" aria-label="Pick a situation">
          {SITUATIONS.map((x) => (
            <button key={x.key} type="button" className="tp-chip" aria-pressed={sit === x.key} onClick={() => setSit(x.key)}>
              {x.label}
            </button>
          ))}
        </div>
      </div>
      <div className="lp-vibe-stage">
        <Pal state={say.mood} size={96} />
        <div className="lp-bubble" aria-live="polite">
          <span className="lp-bubble-tag">Pal · {say.mood}</span>
          <p key={`${vibe}${sit}${n}`} className="lp-vibe-line">{say.line}</p>
          <button type="button" className="lp-vibe-more" onClick={() => setN((v) => v + 1)}>Another line</button>
        </div>
      </div>
    </div>
  );
}

/* ───────── Smooth my week ───────── */

const DAYS = ["Tonight", "Wed", "Thu", "Fri", "Sat", "Sun", "Mon"];
const BEFORE = [40, 35, 150, 30, 0, 20, 0];
const AFTER = [80, 75, 90, 30, 0, 0, 0];
const CAP = 90;
const MAX = 180;

export function WeekDemo() {
  const [smooth, setSmooth] = useState(false);
  const shown = smooth ? AFTER : BEFORE;
  const over = shown.filter((m) => m > CAP).length;

  return (
    <div className="wl">
      <p className="gp-dim wl-sub">
        <span className="wl-key" aria-hidden /> dashed line = your nightly limit (1½h).{" "}
        {over ? `${over} night over it.` : "Every night is under it."}
      </p>
      <div className="wl-bars" role="img" aria-label={shown.map((m, i) => `${DAYS[i]} ${m} minutes`).join(", ")}>
        {shown.map((m, i) => (
          <div key={DAYS[i]} className="wl-col">
            <span className="wl-min">{m ? `${m}m` : ""}</span>
            <div className="wl-track">
              <span className="wl-cap" style={{ bottom: `${(100 * CAP) / MAX}%` }} aria-hidden />
              <motion.i
                data-over={m > CAP || undefined}
                data-today={i === 0 || undefined}
                animate={{ height: `${Math.max(m ? 4 : 0, (100 * m) / MAX)}%` }}
                transition={{ type: "spring", stiffness: 360, damping: 32 }}
              />
            </div>
            <span className="wl-day">{DAYS[i]}</span>
          </div>
        ))}
      </div>
      <div className="wl-actions">
        <button type="button" className="gp-btn gp-primary" onClick={() => setSmooth((v) => !v)}>
          {smooth ? "Undo" : "Smooth my week"}
        </button>
      </div>
      <p className="gp-note">{smooth ? "Work only moved earlier, so nothing ends up late. Due dates didn't change." : "Thursday has 2½h due. Tap to see it spread out."}</p>
    </div>
  );
}

/* ───────── What if my next mark is… ───────── */

export function WhatIfDemo() {
  return <WhatIf marks={[{ percent: 72, weight: 1 }, { percent: 68, weight: 1 }, { percent: 75, weight: 2 }]} target={80} color="var(--mint)" />;
}

/* ───────── Focus timer that actually runs ───────── */

const START = 18 * 60 + 42;
const SESSION = 25 * 60;
const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

export function LiveTimer() {
  const [left, setLeft] = useState(START);
  const [on, setOn] = useState(false);

  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => setLeft((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(id);
  }, [on]);

  const done = left === 0;
  return (
    <div className="lp-timer">
      <span className="gp-dim">Maths · ex 4B</span>
      <b aria-live="off">{mmss(left)}</b>
      <span className="lp-bar"><i style={{ width: `${Math.round((100 * (SESSION - left)) / SESSION)}%`, transition: "width 1s linear" }} /></span>
      <span className="lp-timer-foot">
        <span className="gp-dim">{done ? "Session done. Nice one." : "1h 05m on Maths this week"}</span>
        <button type="button" className="gp-btn gp-primary lp-timer-btn" onClick={() => (done ? (setLeft(START), setOn(false)) : setOn((v) => !v))}>
          {done ? "Again" : on ? "Pause" : "Start"}
        </button>
      </span>
    </div>
  );
}

/* ───────── Flashcards you can flip ───────── */

const DECK = [
  { q: "What is the charge on a chloride ion?", a: "1−", sub: "Chem · ch 5" },
  { q: "Formula for speed?", a: "distance ÷ time", sub: "Physics · ch 2" },
  { q: "Powerhouse of the cell?", a: "The mitochondria", sub: "Bio · ch 1" },
];

export function FlashDemo() {
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [knew, setKnew] = useState(0);
  const [forgot, setForgot] = useState(0);
  const card = DECK[i % DECK.length];

  const next = (ok: boolean) => {
    if (ok) setKnew((v) => v + 1);
    else setForgot((v) => v + 1);
    setFlipped(false);
    setI((v) => v + 1);
  };

  return (
    <div className="lp-flash">
      <FlipCard
        key={i}
        height={150}
        radius={18}
        ariaLabel="Flashcard: tap to flip"
        flipped={flipped}
        onFlipChange={setFlipped}
        front={
          <div className="lp-flash-face">
            <span className="gp-dim">{card.sub} · {(i % DECK.length) + 1} of {DECK.length}</span>
            <b>{card.q}</b>
            <span className="gp-dim lp-flash-hint">Tap to flip</span>
          </div>
        }
        back={
          <div className="lp-flash-face">
            <span className="gp-dim">Answer</span>
            <b className="lp-ans">{card.a}</b>
          </div>
        }
      />
      <div className="lp-flash-actions">
        <button type="button" className="gp-btn" disabled={!flipped} onClick={() => next(false)}>Forgot</button>
        <button type="button" className="gp-btn gp-primary" disabled={!flipped} onClick={() => next(true)}>Knew it</button>
        <span className="gp-dim lp-flash-score">{knew} knew · {forgot} back soon</span>
      </div>
    </div>
  );
}
