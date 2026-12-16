"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { Pal, type PalState } from "./pal";
import { haptic } from "./haptic";
import { useReducedMotion } from "./reduce-motion";

// Sample nights (made up for the demo; nothing here touches the network or AI).
type Task = { line: string; title: string; due: string; min: number; subject: string; check?: string };
type Night = { label: string; date: string; tasks: Task[]; coach: string };

const DOT: Record<string, string> = { Maths: "var(--mint)", Physics: "var(--lav)", History: "var(--orange)", Biology: "var(--pink)", English: "var(--pink)" };
const NIGHTS: Night[] = [
  { label: "Normal night", date: "TUE 9 · DIARY", coach: "Start with Maths. 25 minutes, then a break.", tasks: [
    { line: "Maths: ex 4B q1–12", title: "Maths ex 4B, q1–12", due: "Due Wed", min: 25, subject: "Maths" },
    { line: "Physics w/sheet", title: "Physics worksheet", due: "Due Thu", min: 20, subject: "Physics" },
    { line: "Hist: para source B", title: "History paragraph", due: "Due Wed", min: 15, subject: "History" },
    { line: "Bio: label cell diag", title: "Biology cell diagram", due: "Due Fri", min: 10, subject: "Biology" },
  ] },
  { label: "Exam crunch", date: "WED 10 · DIARY", coach: "Test in 2 days. Weakest topic first.", tasks: [
    { line: "PHYSICS TEST FRI!!", title: "Revise waves (your weakest)", due: "Test Fri", min: 30, subject: "Physics" },
    { line: "revise waves + energy", title: "Past paper, question 3", due: "Test Fri", min: 25, subject: "Physics" },
    { line: "Eng: read ch 3", title: "English, read chapter 3", due: "Due Thu", min: 15, subject: "English" },
  ] },
  { label: "Messy page", date: "?? · DIARY", coach: "Two lines were hard to read. Check them, then go.", tasks: [
    { line: "mths 4b??", title: "Maths ex 4B", due: "Due Wed", min: 25, subject: "Maths", check: "Which questions?" },
    { line: "bio diag (fri?)", title: "Biology diagram", due: "Due Fri", min: 10, subject: "Biology", check: "Due Friday?" },
    { line: "Hist: para source B", title: "History paragraph", due: "Due Wed", min: 15, subject: "History" },
  ] },
];

const EASE = [0.32, 0.72, 0, 1] as const;

/** Hero demo you can play with: Pal reads the diary line by line (or tap a line), then tick tonight's plan off. */
export function NightDemo() {
  const reduce = useReducedMotion();
  const [night, setNight] = useState(0);
  const [read, setRead] = useState(0); // how many diary lines are on the plan so far
  const [done, setDone] = useState<Set<number>>(new Set());
  const [ok, setOk] = useState<Set<number>>(new Set()); // flagged lines the visitor confirmed
  const [run, setRun] = useState(0); // bump to replay the reading
  const [scan, setScan] = useState(false); // nothing is read until the visitor taps Scan
  const [hi, setHi] = useState<number | null>(null); // plan row hovered: light its diary line
  const n = NIGHTS[night];
  const all = n.tasks.length;
  const timers = useRef<number[]>([]);

  // Pal reads one line at a time; reduced motion shows the finished plan at once.
  useEffect(() => {
    const t = timers.current;
    if (!scan) return;
    const steps = reduce ? [0] : n.tasks.map((_, k) => 900 + k * 520);
    steps.forEach((ms, k) => t.push(window.setTimeout(() => setRead((r) => Math.max(r, reduce ? all : k + 1)), ms)));
    return () => { t.forEach(clearTimeout); t.length = 0; };
  }, [night, run, reduce, all, n.tasks, scan]);

  const pick = (k: number) => { if (k === night) return; setHi(null); setScan(false); setNight(k); setRead(0); setDone(new Set()); setOk(new Set()); };
  const replay = () => { setHi(null); setScan(true); setRead(0); setDone(new Set()); setOk(new Set()); setRun((r) => r + 1); };
  const readLine = (k: number) => setRead((r) => Math.max(r, k + 1));
  const tick = (k: number) => {
    const next = new Set(done);
    if (next.has(k)) next.delete(k); else { next.add(k); setHi(null); }
    setDone(next);
    haptic(next.size === all ? "success" : "tap");
  };
  const confirm = (k: number) => { setOk(new Set(ok).add(k)); haptic("tap"); };

  const left = n.tasks.reduce((m, t, k) => (k < read && !done.has(k) ? m + t.min : m), 0);
  const total = n.tasks.reduce((m, t) => m + t.min, 0);
  const doneMin = n.tasks.reduce((m, t, k) => (done.has(k) ? m + t.min : m), 0);
  const flags = n.tasks.filter((t, k) => t.check && k < read && !ok.has(k)).length;
  const reading = read < all;
  const finished = !reading && done.size === all;
  const [pal, say]: [PalState, string] = !scan && read === 0 ? ["talking", "Tap Scan and I'll read your diary."] : reading ? ["thinking", read === 0 ? "Reading your diary…" : `Got ${read} of ${all}…`]
    : finished ? ["celebrate", "Done for tonight. Go rest, you earned it."]
    : flags > 0 ? ["thinking", n.coach]
    : done.size > 0 ? ["focus", `${done.size} done. ${left} minutes to go.`]
    : ["grind", n.coach];

  return (
    <div className="lp3-demo">
      <div className="lp3-tabs" role="tablist" aria-label="Try a night">
        {NIGHTS.map((x, k) => (
          <button key={x.label} type="button" role="tab" aria-selected={k === night} className={k === night ? "on" : undefined} onClick={() => pick(k)}>
            {k === night && <motion.span layoutId="lp3-tab" className="lp3-tab-bg" transition={{ duration: 0.4, ease: EASE }} />}
            <span>{x.label}</span>
          </button>
        ))}
      </div>

      <LayoutGroup id={`night-${night}-${run}`}>
        <div className="lp3-stage">
          <div className="lp3-diary" aria-label="The diary page">
            <span className="lp3-diary-date">{n.date}</span>
            {scan && reading && !reduce && <i key={`beam-${run}-${night}`} className="lp3-beam" aria-hidden />}
            {n.tasks.map((t, k) => k < read ? (
              <span key={k} className="lp3-line read" data-hi={hi === k ? "" : undefined}><s>{t.line}</s></span>
            ) : (
              <button key={k} type="button" className="lp3-line" data-hi={hi === k ? "" : undefined} onPointerEnter={() => setHi(k)} onPointerLeave={() => setHi(null)} onClick={() => { setScan(true); readLine(k); }} aria-label={`Read “${t.line}” into the plan`}>
                <motion.span layoutId={`ln-${k}`} transition={{ duration: 0.6, ease: EASE }} className="lp3-ink">{t.line}</motion.span>
                {scan && k === read && !reduce && <motion.i className="lp3-scan" aria-hidden layoutId="scan" transition={{ duration: 0.35, ease: EASE }} />}
              </button>
            ))}
            {!scan && read === 0 && <button type="button" className="lp3-scanbtn" onClick={() => { haptic("tap"); setScan(true); }}><svg viewBox="0 0 24 24" aria-hidden><path d="M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M4 12h16" /></svg>Scan page</button>}
            {!reading && <button type="button" className="lp3-again" onClick={replay}>Read it again</button>}
          </div>

          <div className="lp3-plan">
            <div className="lp3-plan-head">
              <b>Tonight&apos;s plan</b>
              <span aria-live="polite">{!scan && read === 0 ? `${all} to read` : reading && read === 0 ? "…" : finished ? "All done" : `${left}m left`}</span>
            </div>
            <div className="lp3-bar" aria-hidden><i style={{ width: `${(doneMin / total) * 100}%` }} /></div>
            <ul className="lp3-rows">
              {n.tasks.map((t, k) => k < read && (
                <motion.li key={k} layoutId={`ln-${k}`} transition={{ duration: 0.6, ease: EASE }} className={`lp3-pi${done.has(k) ? " done" : ""}`} onClick={() => tick(k)} onPointerEnter={() => !done.has(k) && setHi(k)} onPointerLeave={() => setHi(null)} onFocus={() => !done.has(k) && setHi(k)} onBlur={() => setHi(null)}>
                  <button type="button" className="lp3-chk" aria-pressed={done.has(k)} aria-label={`${done.has(k) ? "Untick" : "Tick"} ${t.title}`} onClick={(e) => { e.stopPropagation(); tick(k); }}>
                    <svg viewBox="0 0 16 16" aria-hidden><path d="M3.5 8.5l3 3 6-7" /></svg>
                  </button>
                  <motion.span layout="position" className="lp3-pi-t">
                    <b>{t.title}</b>
                    <small>{t.check && !ok.has(k) ? <em>Couldn&apos;t read: {t.check}</em> : `${t.due} · ${t.min}m`}</small>
                  </motion.span>
                  {t.check && !ok.has(k) ? (
                    <button type="button" className="lp3-ok" onClick={(e) => { e.stopPropagation(); confirm(k); }}>Looks right</button>
                  ) : <i style={{ background: DOT[t.subject] }} aria-hidden />}
                </motion.li>
              ))}
              {n.tasks.map((_, k) => k >= read && <li key={`slot-${k}`} className="lp3-slot" aria-hidden />)}
            </ul>
          </div>

          <div className="lp3-coach">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span key={pal} className="lp3-coach-pal" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }} transition={{ duration: 0.3, ease: EASE }}>
                <Pal state={pal} size={56} />
              </motion.span>
            </AnimatePresence>
            <span><small>Pal · tonight&apos;s coach</small><b aria-live="polite">{say}</b></span>
          </div>
        </div>
      </LayoutGroup>
    </div>
  );
}
