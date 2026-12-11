import "./(app)/app.css";
import "./(app)/kit.css";
import "./landing.css";
import "./landing2.css";
import Link from "next/link";
import { BrandLogo } from "@/components/gp/brand";
import { Pal } from "@/components/gp/pal";
import { Plan } from "@/components/gp/demo";
import { HeroStage } from "@/components/gp/hero-stage";
import { LiveTimer, VibeDemo, WeekDemo, WhatIfDemo } from "@/components/gp/landing-demos";
import { DemoButton } from "@/components/gp/demo-button";
import { WipeLink } from "@/components/gp/wipe";
import { CardFlip, Friends, Slide, Tile } from "@/components/gp/landing-parts";
import { NavAutoHide } from "@/components/gp/nav-autohide";
import { MotionKit } from "@/components/gp/motion-kit";

export default function Landing() {
  return (
    <div className="gp lp lp2">
      <NavAutoHide />
      <MotionKit />
      <header className="lp2-nav">
        <BrandLogo href="/" />
        <nav aria-label="Site">
          <a href="#how">How it works</a>
          <a href="#features">Features</a>
          <a href="#parents">Parents</a>
        </nav>
        <div className="lp2-nav-end">
          <WipeLink href="/login" className="lp2-link">Log in</WipeLink>
          <WipeLink href="/signup" className="btn lp2-nav-cta">Sign up</WipeLink>
        </div>
      </header>

      <main>
        {/* Hero: one line, one action, the live demo does the explaining */}
        <section className="lp2-hero">
          <div className="lp2-hero-copy">
            <h1 className="lp2-h1">Diary in.<br /><span className="lp2-soft">Plan out.</span></h1>
            <p className="lp2-lede">Snap your school diary. Get tonight&apos;s plan. Pal keeps you on it. Free for students.</p>
            <div className="lp2-actions">
              <WipeLink href="/signup" className="btn pri lp2-cta">Start free</WipeLink>
              <DemoButton className="btn lp2-ghost" />
            </div>
          </div>
          <div className="lp2-hero-art"><HeroStage /></div>
        </section>

        {/* How it works: three moments, each slides in from alternating sides */}
        <section className="lp2-sec" id="how">
          <Slide from="up"><h2 className="lp2-h2">From bag to bed.</h2></Slide>
          <div className="lp2-steps">
            <Slide from="left" className="lp2-step">
              <div className="lp2-step-text"><h3>Snap</h3><p>Photo or type it. Pal reads it; you check it.</p></div>
              <div className="lp2-step-art"><Plan title="Check what Pal read" confirm /></div>
            </Slide>
            <Slide from="right" className="lp2-step flip">
              <div className="lp2-step-text"><h3>Focus</h3><p>One task at a time. Start with 10 minutes.</p></div>
              <div className="lp2-step-art"><LiveTimer /></div>
            </Slide>
            <Slide from="left" className="lp2-step">
              <div className="lp2-step-text"><h3>Remember</h3><p>Cards come back right before you&apos;d forget.</p></div>
              <div className="lp2-step-art"><CardFlip /></div>
            </Slide>
          </div>
        </section>

        {/* Features bento: each tile is a real, working piece of the app */}
        <section className="lp2-sec" id="features">
          <Slide from="up"><h2 className="lp2-h2">Everything school throws at you.</h2></Slide>
          <div className="lp2-bento">
            <Slide from="up" className="b-wide"><Tile><h3>See Wednesday coming.</h3><WeekDemo /></Tile></Slide>
            <Slide from="up" delay={0.06} className="b-tall"><Tile glow="rgba(201,170,255,.2)"><h3>Talks like you.</h3><VibeDemo /></Tile></Slide>
            <Slide from="up" delay={0.04}><Tile><h3>What if my next mark is…</h3><WhatIfDemo /></Tile></Slide>
            <Slide from="up" delay={0.1}><Tile glow="rgba(255,120,180,.16)"><h3>Study together.</h3><Friends /></Tile></Slide>
          </div>
        </section>

        {/* Parents: three tiny steps, no wall of text */}
        <section className="lp2-sec" id="parents">
          <Slide from="up"><h2 className="lp2-h2">Parents see effort, not secrets.</h2></Slide>
          <div className="lp2-parent">
            {[["Student", "makes a one-time code"], ["Parent", "enters it once"], ["Together", "see study time and exams"]].map(([a, b], i) => (
              <Slide key={a} from="up" delay={i * 0.06}>
                <div className="lp2-pstep"><b>{a}</b><span>{b}</span></div>
              </Slide>
            ))}
          </div>
          <p className="lp2-note">Never diary photos, notes or chats with Pal. Diary photos are deleted right after reading; none are kept. Unlink any time.</p>
        </section>

        <section className="lp2-final">
          <Slide from="up"><Pal state="celebrate" size={130} /></Slide>
          <Slide from="up" delay={0.06}><h2 className="lp2-h2">Ready when your homework is.</h2></Slide>
          <Slide from="up" delay={0.12}><WipeLink href="/signup" className="btn pri lp2-cta">Start free</WipeLink></Slide>
        </section>
      </main>

      <footer className="lp2-foot">
        <div className="lp2-foot-top">
          <div className="lp2-foot-brand">
            <BrandLogo href="/" />
            <p>Your school diary in. Tonight&apos;s plan out.</p>
          </div>
          <nav aria-label="Product">
            <b>Product</b>
            <a href="#how">How it works</a>
            <a href="#features">Features</a>
            <a href="#parents">For parents</a>
            <Link href="/about">How it works &amp; credits</Link>
          </nav>
          <nav aria-label="Account">
            <b>Account</b>
            <WipeLink href="/signup">Sign up</WipeLink>
            <WipeLink href="/login">Log in</WipeLink>
            <Link href="/signup?role=parent">Parent or teacher</Link>
          </nav>
          <div className="lp2-foot-trust">
            <b>Privacy</b>
            <span>Photos deleted after reading</span>
            <span>Nicknames, not real names</span>
            <span>You check every AI draft</span>
          </div>
        </div>
        <div className="lp2-wordmark" aria-hidden>Grind<b>Pal</b></div>
        <div className="lp2-foot-bottom">
          <span>© 2026 GrindPal</span>
        </div>
      </footer>
    </div>
  );
}
