"use client";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";

const KEY = "gp_tour_done";
const STEPS = [
  { title: "1. Snap your diary", body: "Take a photo of today's homework page, or type it. AI reads it and you check every item before it's saved.", href: "/diary", cta: "Open Diary" },
  { title: "2. Start tonight", body: "Your plan for tonight is built from what's due. Work through it one item at a time, starting with just 10 minutes.", href: "/tonight", cta: "See tonight" },
  { title: "3. Watch it add up", body: "Homework, focus time and quizzes earn XP, beat exam bosses and fill your progress charts.", href: "/progress", cta: "See progress" },
];

// localStorage read without a hydration mismatch: the server (and first paint) assume the tour is done.
const subscribe = () => () => {};
const seen = () => localStorage.getItem(KEY) === "1";

/** First-visit tour on Today: three steps, skippable, shown once per browser. */
export function Tour() {
  const done = useSyncExternalStore(subscribe, seen, () => true);
  const [step, setStep] = useState(0);
  const [closed, setClosed] = useState(false);
  if (done || closed) return null;
  const finish = () => (localStorage.setItem(KEY, "1"), setClosed(true));
  const s = STEPS[step];
  return (
    <section className="gp-list" aria-label="Quick tour" aria-live="polite">
      <div style={{ flexDirection: "column", alignItems: "stretch", gap: 10, padding: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "baseline" }}>
          <b>{s.title}</b>
          <button type="button" className="gp-btn" style={{ minHeight: 44 }} onClick={finish}>Skip tour</button>
        </div>
        <p className="gp-dim">{s.body}</p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link href={s.href} className="gp-btn" onClick={finish}>{s.cta}</Link>
          <button type="button" className="gp-btn gp-primary" onClick={() => (step < STEPS.length - 1 ? setStep(step + 1) : finish())}>
            {step < STEPS.length - 1 ? "Next" : "Got it"}
          </button>
        </div>
      </div>
    </section>
  );
}
