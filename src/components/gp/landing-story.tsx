"use client";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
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

/** "How a night goes": the section pins, the four steps slide sideways as you scroll and a line draws across.
 *  When the last step lands the pin releases and the page scrolls down normally again. */
export function NightStory() {
  const root = useRef<HTMLElement>(null);
  const track = useRef<HTMLOListElement>(null);
  const line = useRef<HTMLSpanElement>(null);
  const [on, setOn] = useState(0);
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();
    mm.add("(min-width: 900px) and (prefers-reduced-motion: no-preference)", () => {
      const el = root.current!, tr = track.current!;
      if (document.documentElement.classList.contains("gp-reduce")) return;
      const dist = () => tr.scrollWidth - el.clientWidth;
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: el, start: "top top", end: () => `+=${dist() + window.innerHeight * 0.4}`,
          pin: true, pinSpacing: true, scrub: 0.6, anticipatePin: 1, invalidateOnRefresh: true,
          onUpdate: (st) => setOn(Math.min(STEPS.length - 1, Math.floor(st.progress * STEPS.length * 0.999))),
        },
      });
      tl.to(tr, { x: () => -dist(), ease: "none" }, 0).fromTo(line.current, { scaleX: 0 }, { scaleX: 1, ease: "none" }, 0);
      return () => tl.kill();
    });
    return () => mm.revert();
  }, []);
  return (
    <section className="lp3-story" id="how" ref={root}>
      <div className="lp3-story-head">
        <h2 className="lp3-h2">From panic scribble to done. Four steps.</h2>
      </div>
      <div className="lp3-viewport">
        <ol className="lp3-track" ref={track}>
          <li className="lp3-prog" aria-hidden>
            <span className="lp3-prog-line" ref={line} />
            {STEPS.map((x, i) => <i key={x.t} className={i <= on ? "on" : undefined} style={{ "--i": i } as React.CSSProperties}>{i + 1}</i>)}
          </li>
          {STEPS.map((x, i) => (
            <li key={x.t} className={`lp3-card${i === on ? " on" : ""}`}>
              <div className="lp3-card-copy">
                <span className="lp3-n">{i + 1}</span>
                <h3>{x.t}</h3><p>{x.d}</p>
              </div>
              <div className="lp3-card-scene">
                <div className="lp3-scene-pal"><Pal state={x.pal} size={88} /><span className="lp3-say">{x.say}</span></div>
                {x.art}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
