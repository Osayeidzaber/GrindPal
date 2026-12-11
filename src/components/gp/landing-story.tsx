"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Pal, type PalState } from "./pal";

const STEPS: { t: string; d: string; pal: PalState; say: string; art: React.ReactNode }[] = [
  { t: "Snap the chaos", d: "One photo of that diary page you scribbled in a rush. Or just type it. Pal reads subjects, tasks and due dates.", pal: "thinking", say: "Reading your handwriting… brave of you.",
    art: <div className="lp3-art-diary"><span>Maths ex 4B q1–12</span><span>Phys w/sheet THU</span><span>hist para??</span></div> },
  { t: "You stay the boss", d: "Nothing saves until you say so. Wrong date? One tap. Pal flags anything it isn't sure about.", pal: "talking", say: "I flagged 1 line. You decide.",
    art: <div className="lp3-art-rows"><span className="ok">✓ Maths ex 4B · Wed</span><span className="ok">✓ Physics worksheet · Thu</span><span className="warn">? History paragraph · check</span></div> },
  { t: "Ten minutes. That's it.", d: "Tonight's plan is sorted by what's due first, and the first step is tiny on purpose. Starting is the hard part.", pal: "focus", say: "Just ten. I'll keep time.",
    art: <div className="lp3-art-timer"><b>10:00</b><i /></div> },
  { t: "Pal won't let it slide", d: "Streaks, bosses for every exam, and a nudge at 7pm if tonight hasn't started. Annoying? Slightly. Works? Very.", pal: "celebrate", say: "13 days. Don't you dare break it.",
    art: <div className="lp3-art-streak"><b>13</b><span>day streak</span></div> },
];

/** "How a night goes": the left side follows whichever step is in view: Pal, a speech line and a tiny picture of that step. */
export function NightStory() {
  const [on, setOn] = useState(0);
  const refs = useRef<(HTMLLIElement | null)[]>([]);
  useEffect(() => {
    const io = new IntersectionObserver((es) => {
      for (const e of es) if (e.isIntersecting) setOn(Number((e.target as HTMLElement).dataset.i));
    }, { rootMargin: "-45% 0px -45% 0px" });
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);
  const s = STEPS[on];
  return (
    <section className="lp3-story" id="how">
      <div className="lp3-stick">
        <h2 className="lp3-h2">From panic scribble to done. Four steps.</h2>
        <div className="lp3-scene">
          <div className="lp3-rail" aria-hidden><i style={{ height: `${((on + 1) / STEPS.length) * 100}%` }} /></div>
          <AnimatePresence initial={false}>
            <motion.div key={on} className="lp3-scene-in" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3, ease: "easeOut" }}>
              <div className="lp3-scene-pal"><Pal state={s.pal} size={120} /><span className="lp3-say">{s.say}</span></div>
              {s.art}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
      <ol className="lp3-steps">
        {STEPS.map((x, i) => (
          <li key={x.t} ref={(el) => { refs.current[i] = el; }} data-i={i} className={i === on ? "on" : undefined}>
            <span className="lp3-n">{i + 1}</span>
            <div><h3>{x.t}</h3><p>{x.d}</p></div>
          </li>
        ))}
      </ol>
    </section>
  );
}
