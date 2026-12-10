import "./(app)/app.css";
import "./landing.css";
import Link from "next/link";
import { BrandLogo } from "@/components/gp/brand";
import { Pal } from "@/components/gp/pal";
import { Plan } from "@/components/gp/demo";
import { HeroStage } from "@/components/gp/hero-stage";
import { Appear, SpecularCta } from "@/components/gp/landing-fx";
import { FlashDemo, LiveTimer, VibeDemo, WeekDemo, WhatIfDemo } from "@/components/gp/landing-demos";
import { DemoButton } from "@/components/gp/demo-button";

export default function Landing() {
  return (
    <div className="gp lp">
      <header className="gp-top">
        <BrandLogo href="/" />
        <nav className="lp-nav">
          <Link href="/login" className="gp-btn">Log in</Link>
          <Link href="/signup" className="gp-btn gp-primary lp-nav-cta">Scan my diary</Link>
        </nav>
      </header>

      <main className="gp-main lp-main">
        <section className="lp-hero">
          <div className="lp-copy">
            <h1 className="lp-h1">Your school diary in. Tonight&apos;s plan out.</h1>
            <p className="lp-lede">
              Snap the homework you scribbled down at school. GrindPal turns it into a plan for tonight, then keeps you on it with a focus timer, practice tests and a pal who notices.
            </p>
            <div className="lp-actions">
              <SpecularCta href="/signup">Scan my diary</SpecularCta>
              <DemoButton />
              <span className="lp-login">Already using GrindPal? <Link href="/login">Log in</Link></span>
            </div>
            <p className="lp-sub">Free, for students only. Or try the demo: a sample student, no password, no photos.</p>
            <p className="lp-chip"><span aria-hidden>✓</span> Photos are deleted as soon as they&apos;re read</p>
          </div>
          <HeroStage />
        </section>

        <section className="lp-section">
          <h2 className="lp-h2">From bag to bed.</h2>
          <ol className="lp-evening">
            <li id="diary-scan" className="lp-show">
              <Appear className="lp-show-grid">
              <div className="lp-show-text">
                <span className="lp-time">4:30 · Get home</span>
                <h3>Snap the diary, check what Pal read</h3>
                <p className="gp-dim">GrindPal reads the homework and tests and flags what it couldn&apos;t read. Untick anything wrong or fix a date in a tap; only what you confirm is added. Then the photo is deleted.</p>
              </div>
              <div className="lp-show-art"><Plan title="Check what Pal read" confirm /></div>
              </Appear>
            </li>
            <li id="timetable" className="lp-show lp-show-flip">
              <Appear className="lp-show-grid">
              <div className="lp-show-text">
                <span className="lp-time">Once · Set up</span>
                <h3>Due dates from your timetable</h3>
                <p className="gp-dim">Scan your timetable once. &ldquo;Due next Physics&rdquo; becomes a real date, and tonight is planned around tomorrow&apos;s lessons.</p>
              </div>
              <div className="lp-show-art">
                <div className="lp-tt">
                  <span>Wed 10</span><span>Thu 11</span>
                  <b>Maths</b><b className="lp-tt-hit">Physics</b>
                  <b>English</b><b>Chem</b>
                </div>
                <p className="lp-tt-note">&ldquo;Physics w/sheet due next lesson&rdquo; → <strong>Thu 11</strong></p>
              </div>
              </Appear>
            </li>
            <li id="focus-timer" className="lp-show">
              <Appear className="lp-show-grid">
              <div className="lp-show-text">
                <span className="lp-time">7:00 · Work through tonight</span>
                <h3>A focus timer that keeps counting</h3>
                <p className="gp-dim">Tick tasks off and run 25-minute sessions per subject. Close the tab and your time is still counted. Hit Start to try it.</p>
              </div>
              <div className="lp-show-art">
                <LiveTimer />
              </div>
              </Appear>
            </li>
            <li id="practice" className="lp-show lp-show-flip">
              <Appear className="lp-show-grid">
              <div className="lp-show-text">
                <span className="lp-time">Before exams</span>
                <h3>Practice tests on your weak topics</h3>
                <p className="gp-dim">Timed tests with explanations, and flashcards that come back right before you&apos;d forget. Compare study time with friends, never your notes or grades.</p>
              </div>
              <div className="lp-show-art">
                <FlashDemo />
              </div>
              </Appear>
            </li>
          </ol>
        </section>

        <section className="lp-section" id="pal">
          <h2 className="lp-h2">Pal says it how you would.</h2>
          <p className="lp-lede">Pick a vibe and a situation. Same facts, different mouth. Pal&apos;s lines come from rules, not AI, so they&apos;re instant and never make things up.</p>
          <Appear><VibeDemo /></Appear>
        </section>

        <section className="lp-section" id="crunch">
          <h2 className="lp-h2">See the crunch before it hits.</h2>
          <p className="lp-lede">Two real tools from inside the app. Try them: nothing here is saved.</p>
          <Appear className="lp-bento">
            <div className="gp-tile lp-bento-tile">
              <h3>Smooth my week</h3>
              <WeekDemo />
            </div>
            <div className="gp-tile lp-bento-tile">
              <h3>What if my next mark is…</h3>
              <p className="gp-dim">Drag it. Your grade, the trend and the gap to your target update live.</p>
              <WhatIfDemo />
            </div>
          </Appear>
        </section>

        <section className="lp-cta">
          <Pal state="celebrate" size={120} />
          <h2 className="lp-h2">Ready when your homework is.</h2>
          <Link href="/signup" className="gp-btn gp-primary lp-btn-lg">Scan my diary</Link>
        </section>
      </main>
      <footer className="lp-footer">
        <div className="lp-footer-inner">
          <div className="lp-footer-grid">
            <div className="lp-footer-brand">
              <BrandLogo href="/" />
              <p className="gp-dim">
                Snap your school diary, get tonight&apos;s plan, and stay on top of homework and exams without turning study into a chore.
              </p>
            </div>

            <nav className="lp-footer-col" aria-label="How GrindPal works">
              <h2 className="lp-footer-head">How it works</h2>
              <ul>
                <li><a href="#diary-scan">Diary scan &amp; review</a></li>
                <li><a href="#timetable">Timetable due dates</a></li>
                <li><a href="#focus-timer">Server-timed focus</a></li>
                <li><a href="#practice">Practice tests &amp; flashcards</a></li>
                <li><a href="#pal">Pal&apos;s vibes</a></li>
                <li><a href="#crunch">Week crunch &amp; what-if</a></li>
              </ul>
            </nav>

            <nav className="lp-footer-col" aria-label="Accounts">
              <h2 className="lp-footer-head">Accounts</h2>
              <ul>
                <li><Link href="/signup">Student sign up</Link></li>
                <li><Link href="/signup?role=parent">Parent portal</Link></li>
                <li><Link href="/signup?role=teacher">Teacher portal</Link></li>
                <li><Link href="/login">Log in</Link></li>
              </ul>
            </nav>

            <div className="lp-footer-col">
              <h2 className="lp-footer-head">Privacy &amp; safety</h2>
              <ul className="lp-footer-facts">
                <li>Photos deleted right after scan</li>
                <li>Nicknames only, no real names</li>
                <li>AI drafts checked before saving</li>
                <li>One-time parent &amp; teacher codes</li>
              </ul>
            </div>
          </div>

          <div className="lp-footer-bottom">
            <span>
              &copy; 2026 <b className="gp-foot-brand">Grind<span className="gp-logo-pal">Pal</span></b> · Built for the GlenTech &ldquo;Your Smart Study Space&rdquo; hackathon
            </span>
            <div className="lp-footer-links">
              <Link href="/login">Log in</Link>
              <Link href="/signup">Get started</Link>
              <a href="https://hugeicons.com" target="_blank" rel="noopener noreferrer">Icons by Hugeicons</a> · Components from <a href="https://reactbits.dev" target="_blank" rel="noopener noreferrer">React Bits</a>, <a href="https://www.cult-ui.com" target="_blank" rel="noopener noreferrer">Cult UI</a> and <a href="https://magicui.design" target="_blank" rel="noopener noreferrer">Magic UI</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
