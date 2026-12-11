"use client";
import { useEffect } from "react";
import { TextAnimate } from "@/components/cult/text-animate";

/**
 * Landing headline, revealed line by line. On a first visit the root layout's boot script sets html[data-intro],
 * which shows the CSS preloader (.lp2-intro, 0.8s); the headline waits for it, then the flag is cleared so
 * coming back to / in the same session doesn't replay it.
 */
export function HeroTitle() {
  // Only feeds the animation delay, never the markup, so reading the DOM here can't cause a hydration mismatch.
  const intro = typeof document !== "undefined" && document.documentElement.hasAttribute("data-intro");
  useEffect(() => {
    const t = setTimeout(() => document.documentElement.removeAttribute("data-intro"), 900);
    return () => clearTimeout(t);
  }, []);
  const d = intro ? 0.7 : 0.05;
  return (
    <h1 className="lp2-h1">
      <TextAnimate text="Diary in." delay={d} />
      <br />
      <TextAnimate className="lp2-soft" text="Plan out." delay={d + 0.16} />
    </h1>
  );
}

/** The preloader itself: hidden unless html[data-intro]. Pure CSS, never blocks clicks. */
export function Intro() {
  return (
    <div className="lp2-intro" aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/pal/png/grind-256.png" alt="" width={76} height={76} />
    </div>
  );
}
