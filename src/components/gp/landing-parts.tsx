"use client";
import type { ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import AnimatedContent from "@/components/rb/AnimatedContent";
import SpotlightCard from "@/components/rb/SpotlightCard";
import FlipCard from "@/components/rb/FlipCard";
import { AvatarCircles } from "@/components/magic/avatar-circles";
import { AnimatedList } from "@/components/magic/animated-list";

/** Slides in from the side as it scrolls into view. `from="right"` comes in from the right. */
export function Slide({ children, from = "left", delay = 0, className }: { children: ReactNode; from?: "left" | "right" | "up"; delay?: number; className?: string }) {
  return (
    // Side-slides tell the "bag to bed" story; everything else just rises a little. No blur: it reads soft and janks.
    <AnimatedContent className={className} direction={from === "up" ? "vertical" : "horizontal"} reverse={from === "left"} distance={from === "up" ? 20 : 64} duration={from === "up" ? 0.5 : 0.8} delay={delay} blur={0} initialOpacity={0} threshold={0.18} once>
      {children}
    </AnimatedContent>
  );
}

/** Big glowing tile with the cursor spotlight. */
export function Tile({ children, className, glow = "rgba(255,255,255,.07)" }: { children: ReactNode; className?: string; glow?: string }) {
  return (
    <SpotlightCard className={`lp2-tile ${className ?? ""}`} spotlightColor={glow} spotlightSize={420} borderGlow={0.5} theme="dark">
      {children}
    </SpotlightCard>
  );
}

export function CardFlip() {
  const reduce = useReducedMotion();
  return (
    <div className="lp2-flip">
      <FlipCard
        flipOnClick
        tilt={!reduce}
        front={<div className="lp2-face"><span className="sm dm">Physics · tap to flip</span><b>v = f × λ. What&apos;s v if f = 50 Hz and λ = 4 m?</b></div>}
        back={<div className="lp2-face lp2-back"><span className="sm">Answer</span><b>200 m/s</b><span className="sm">Comes back in 3 days, right before you&apos;d forget.</span></div>}
      />
    </div>
  );
}

export function Friends() {
  return (
    <div className="st" style={{ gap: 10 }}>
      <AvatarCircles names={["mira.k", "yus7", "lenz", "omz", "pri", "sammo", "noor_b"]} max={5} />
      <AnimatedList className="st lp2-feed" delay={1400}>
        <div className="row"><span className="dot" style={{ background: "var(--mint)" }} /><span className="sm">mira.k finished a Physics worksheet</span></div>
        <div className="row"><span className="dot" style={{ background: "var(--lav)" }} /><span className="sm">yus7 focused 45 min on Maths</span></div>
        <div className="row"><span className="dot" style={{ background: "var(--pink)" }} /><span className="sm">lenz beat the Chemistry boss</span></div>
      </AnimatedList>
    </div>
  );
}

