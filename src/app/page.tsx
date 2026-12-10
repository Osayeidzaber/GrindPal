import "./(app)/app.css";
import "./landing.css";
import Image from "next/image";
import Link from "next/link";
import { Pal, type PalState } from "@/components/gp/pal";
import { SpotlightTile } from "@/components/gp/motion";

const FEATURES = [
  { pal: "thinking", color: "var(--mint)", title: "Snap your diary, get tonight's plan", body: "Photograph your school diary. GrindPal reads the homework and tests, shows you exactly what it couldn't read, and only adds what you confirm." },
  { pal: "grind", color: "var(--lav)", title: "Due dates from your timetable", body: "Scan your timetable once. \"Due next Physics\" becomes a real date, and tonight's work is planned around the subjects you have tomorrow." },
  { pal: "focus", color: "var(--orange)", title: "A focus timer that counts", body: "25-minute sessions tracked per subject, kept by the server so closing the tab never loses your time." },
  { pal: "panic", color: "var(--pink)", title: "Practice tests before exams", body: "Timed tests on the topics you add, with hard mode, explanations, and flashcards that come back right before you'd forget." },
  { pal: "done", color: "var(--mint)", title: "See where your time goes", body: "Minutes, homework and mastery for every subject, plus goals that fill in by themselves." },
  { pal: "sleepy", color: "var(--lav)", title: "Friends, without the oversharing", body: "Add friends by code and compare homework done and study time. Never your notes, tasks or grades." },
];

export default function Landing() {
  return (
    <div className="gp lp">
      <header className="gp-top">
        <Link href="/" className="gp-logo">
          <Image src="/pal/png/icon-256.png" alt="" width={36} height={36} style={{ borderRadius: 11 }} />
          grindpal
        </Link>
        <nav style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
          <Link href="/login" className="gp-btn">Log in</Link>
          <Link href="/signup" className="gp-btn gp-primary">Get started</Link>
        </nav>
      </header>

      <main className="gp-main" style={{ gap: 96 }}>
        <section className="lp-hero">
          <div className="gp-stack" style={{ gap: 24 }}>
            <h1 className="gp-big lp-h1">Your school diary in. Tonight&apos;s plan out.</h1>
            <p className="gp-dim" style={{ fontSize: 19, maxWidth: 520, lineHeight: 1.5 }}>
              GrindPal turns the homework you scribbled down at school into a plan for tonight, then keeps you on it with a focus timer, practice tests and a pal who notices.
            </p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Link href="/signup" className="gp-btn gp-primary" style={{ minHeight: 56, padding: "0 28px", fontSize: 17 }}>Make your study space</Link>
              <Link href="/login" className="gp-btn" style={{ minHeight: 56 }}>I have an account</Link>
            </div>
            <p className="gp-note">Free for students. Made for students only, no parent or teacher logins.</p>
          </div>
          <div className="lp-stage" aria-hidden>
            <Pal state="grind" size={260} />
            <div className="lp-card lp-c1"><b>Physics worksheet</b><span>Due Thu · 30 min</span></div>
            <div className="lp-card lp-c2" style={{ background: "var(--pink)" }}><b className="gp-big" style={{ fontSize: 40 }}>4 days</b><span>until Chemistry test</span></div>
            <div className="lp-card lp-c3" style={{ background: "var(--mint)" }}><b className="gp-big" style={{ fontSize: 36 }}>2h 15m</b><span>studied this week</span></div>
          </div>
        </section>

        <section className="gp-stack" style={{ gap: 28 }}>
          <h2 style={{ fontSize: 40, fontWeight: 650, maxWidth: 640 }}>Everything after the school bell, in one place.</h2>
          <div className="lp-grid">
            {FEATURES.map((f) => (
              <SpotlightTile key={f.title} className="gp-stack" style={{ gap: 14 }}>
                <span style={{ width: 64, height: 64, borderRadius: 20, background: f.color, display: "grid", placeItems: "center" }}>
                  <Pal state={f.pal as PalState} size={48} />
                </span>
                <h3 style={{ fontSize: 20, fontWeight: 650 }}>{f.title}</h3>
                <p className="gp-dim" style={{ lineHeight: 1.55 }}>{f.body}</p>
              </SpotlightTile>
            ))}
          </div>
        </section>

        <section className="gp-tile lp-how">
          <h2 style={{ fontSize: 32, fontWeight: 650 }}>How an evening goes</h2>
          <ol>
            <li><b>Get home.</b> <span className="gp-dim">Snap today&apos;s diary page.</span></li>
            <li><b>Check it.</b> <span className="gp-dim">Untick anything wrong, fix a date.</span></li>
            <li><b>Work through tonight.</b> <span className="gp-dim">Tick tasks off, run a focus session.</span></li>
            <li><b>Before exams.</b> <span className="gp-dim">Take a practice test on your weak topics.</span></li>
          </ol>
        </section>

        <section className="lp-cta">
          <Pal state="celebrate" size={120} />
          <h2 style={{ fontSize: 44, fontWeight: 650 }}>Ready when your homework is.</h2>
          <Link href="/signup" className="gp-btn" style={{ background: "var(--ink)", color: "#fff", borderColor: "var(--ink)", minHeight: 56, padding: "0 28px" }}>Get started free</Link>
        </section>
      </main>
      <footer className="gp-top gp-note" style={{ justifyContent: "center", paddingBottom: 32 }}>GrindPal · made for the GlenTech hackathon</footer>
    </div>
  );
}
