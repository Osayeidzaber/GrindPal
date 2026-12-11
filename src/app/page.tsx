import "./(app)/app.css";
import "./(app)/kit.css";
import "./landing.css";
import "./landing2.css";
import "./landing3.css";
import Link from "next/link";
import { BrandLogo } from "@/components/gp/brand";
import { Pal } from "@/components/gp/pal";
import { LiveTimer, WeekDemo, WhatIfDemo, VibeDemo, FlashDemo, CrunchDemo, PaperDemo } from "@/components/gp/landing-demos";
import { DemoButton } from "@/components/gp/demo-button";
import { WipeLink } from "@/components/gp/wipe";
import { MotionKit } from "@/components/gp/motion-kit";
import { Intro } from "@/components/gp/landing-intro";
import { NavEnd, StartCta } from "@/components/gp/landing-auth";
import { NightDemo } from "@/components/gp/landing-night";
import { NightStory } from "@/components/gp/landing-story";

const MORE: [string, string, string][] = [
  ["🧠", "Teach Pal", "Explain a topic to Pal. It asks the dumb questions your teacher would."],
  ["🎯", "Exam technique", "Paste a question. Get the command word, marks and how long to spend."],
  ["⚔️", "Exam bosses", "Every test is a boss. Study that subject, deal damage, claim loot."],
  ["📒", "Notes → flashcards", "Turn a page of notes into a deck in one tap."],
  ["🎒", "Pack my bag", "Tomorrow's books from your timetable, plus what's due."],
  ["🏆", "Friends league", "Weekly focus minutes with your friends. Nicknames only."],
  ["💬", "Ask Pal", "Stuck at 11pm? Pal explains it. It won't do it for you."],
  ["🗓", "Timetable scan", "Snap your class timetable once; \"next Physics lesson\" becomes a date."],
];

const ICO: Record<string, string> = {"📸": `<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>`,"⏱": `<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>`,"🃏": `<rect x="4" y="5" width="12" height="15" rx="2"/><path d="M8 3h10a2 2 0 0 1 2 2v13"/>`,"📅": `<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>`,"📝": `<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h5"/>`,"🎯": `<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>`,"🎒": `<path d="M6 9a6 6 0 0 1 12 0v11H6z"/><path d="M9 4a3 3 0 0 1 6 0M9 14h6"/>`,"🗓": `<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 14h2M14 14h2M8 17h2"/>`,"🧠": `<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 3 5 3 3 0 0 0 5 1V5a3 3 0 0 0-3-1zM15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-3 5 3 3 0 0 1-5 1"/>`,"💬": `<path d="M4 5h16v11H9l-5 4z"/>`,"👪": `<circle cx="9" cy="8" r="3.5"/><path d="M3 20a6 6 0 0 1 12 0M16 4.5a3.5 3.5 0 0 1 0 7M21 20a6 6 0 0 0-4-5.6"/>`,"🔥": `<path d="M12 3s5 4.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 1.5-4S9 12 11 12c0-4 1-9 1-9z"/>`,"⚔️": `<path d="M4 4l10 10M14 14l2 4 2-2-4-2M20 4L10 14M10 14l-2 4-2-2 4-2"/>`,"🏆": `<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 21h8"/>`,"📒": `<path d="M5 3h12a2 2 0 0 1 2 2v16H7a2 2 0 0 1-2-2z"/><path d="M9 3v18"/>`,"📈": `<path d="M3 20h18M5 16l5-5 4 3 6-7"/>`};
function Ico({ k }: { k: string }) {
  return <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden dangerouslySetInnerHTML={{ __html: ICO[k] ?? "" }} />;
}

export default function Landing() {
  return (
    <div className="gp lp lp3">
      <Intro />
      <MotionKit />
      <header className="lp3-nav">
        <BrandLogo href="/" />
        <nav aria-label="Site">
          <a href="#how">How it works</a>
          <a href="#features">Features</a>
          <a href="#parents">Parents</a>
          <Link href="/about">AI &amp; privacy</Link>
        </nav>
        <NavEnd />
      </header>

      <main>
        <section className="lp3-hero">
          <div className="lp3-glow" aria-hidden />
          <div className="lp3-hero-copy">
            <h1 className="lp3-h1"><span>Diary in.</span><span>Plan out.</span></h1>
            <p className="lp3-lede">Snap the homework you scribbled in your diary. Pal turns it into tonight&apos;s plan, sorted by what&apos;s due first. Free for students.</p>
            <div className="lp3-actions"><StartCta /><DemoButton className="btn lp2-ghost" /></div>
            <p className="lp3-trust">Diary photos are deleted right after reading.</p>
          </div>
          <NightDemo />
        </section>

        <NightStory />

        <section className="lp3-sec" id="features">
          <div className="lp3-sec-head">
            <h2 className="lp3-h2">Built for the night before. And the night before that.</h2>
            <p>Every tile here is the real thing. Poke it.</p>
          </div>
          <div className="lp3-bento">
            <div className="lp3-b w4 solid lav"><h3>Exam crunch, handled</h3><CrunchDemo /></div>
            <div className="lp3-b w8"><h3>See Wednesday coming</h3><WeekDemo /></div>
            <div className="lp3-b w4"><h3>A timer that counts</h3><LiveTimer /></div>
            <div className="lp3-b w4"><h3>Cards that come back</h3><FlashDemo /></div>
            <div className="lp3-b w4 solid pink"><h3>Past papers, graded</h3><PaperDemo /></div>
            <div className="lp3-b w6"><h3>Know what you need</h3><WhatIfDemo /></div>
            <div className="lp3-b w6"><h3>Pal talks your language</h3><VibeDemo /></div>
          </div>
          <div className="lp3-more">
            <h3>Also inside</h3>
            <ul>
              {MORE.map(([e, t, d]) => (
                <li key={t}><span className="lp3-more-ico"><Ico k={e} /></span><b>{t}</b><span>{d}</span></li>
              ))}
            </ul>
          </div>
        </section>

        <section className="lp3-parents" id="parents">
          <div className="lp3-par-copy">
            <h2 className="lp3-h2">Parents see the effort. Not the drama.</h2>
            <p>Your kid shares a one-time code. You see study time, homework done and test dates. Never their notes, photos or chats with Pal. They can unlink any time, so it stays fair.</p>
            <Link href="/signup?role=parent" className="btn">I&apos;m a parent or teacher</Link>
          </div>
          <div className="lp3-par-card">
            <div className="lp3-par-head"><b>Nova · this week</b><span className="tag">linked</span></div>
            <div className="lp3-par-stats">
              <div><b>4h 12m</b><small>studied</small></div>
              <div><b>9/11</b><small>homework done</small></div>
              <div><b>2</b><small>tests ahead</small></div>
            </div>
            <ul className="lp3-par-tests">
              <li><i style={{ background: "var(--lav)" }} />Physics mid-term<span>in 5 days</span></li>
              <li><i style={{ background: "var(--mint)" }} />Maths algebra test<span>in 8 days</span></li>
            </ul>
          </div>
        </section>

        <section className="lp3-cta">
          <div>
            <h2 className="lp3-h2">Your diary is already in your bag. Use it.</h2>
            <div className="lp3-actions"><StartCta /><DemoButton className="btn lp2-ghost" /></div>
          </div>
          <span className="lp3-bob"><Pal state="celebrate" size={190} /></span>
        </section>
      </main>

      <footer className="lp3-foot">
        <div className="lp3-foot-cols">
          <div className="lp3-foot-brand">
            <BrandLogo href="/" />
            <p>A calm study space for school nights. Built for the GlenTech Summit AI Hackathon.</p>
          </div>
          <nav aria-label="Product"><b>Product</b><a href="#how">How it works</a><a href="#features">Features</a><DemoButton className="lp3-foot-link" /></nav>
          <nav aria-label="Account"><b>Account</b><WipeLink href="/signup">Sign up</WipeLink><WipeLink href="/login">Log in</WipeLink><Link href="/signup?role=parent">Parent or teacher</Link></nav>
          <nav aria-label="Trust"><b>Trust</b><Link href="/about">How AI is used</Link><Link href="/about">Your data</Link><Link href="/about">Credits</Link></nav>
        </div>
        <div className="lp3-wordwrap" aria-hidden>
          <span className="lp3-peek"><Pal state="love" size={120} /></span>
          <div className="lp3-word">{[..."Grind"].map((c, i) => <span key={i}>{c}</span>)}{[..."Pal"].map((c, i) => <span key={`p${i}`} className="pal">{c}</span>)}</div>
        </div>
        <div className="lp3-foot-bottom"><span>© 2026 GrindPal</span></div>
      </footer>
    </div>
  );
}
