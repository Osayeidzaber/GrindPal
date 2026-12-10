import "./(app)/app.css";
import "./landing.css";
import Image from "next/image";
import Link from "next/link";
import { Pal } from "@/components/gp/pal";
import { DiaryPage, Plan } from "@/components/gp/demo";
import { Appear, SpecularCta, StageHeat } from "@/components/gp/landing-fx";

export default function Landing() {
  return (
    <div className="gp lp">
      <header className="gp-top">
        <Link href="/" className="gp-logo">
          <Image src="/pal/png/icon-256.png" alt="" width={36} height={36} style={{ borderRadius: 11 }} />
          grindpal
        </Link>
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
              <span className="lp-login">Already using GrindPal? <Link href="/login">Log in</Link></span>
            </div>
            <p className="lp-sub">Free, for students only. Make an account, then snap your first page.</p>
            <p className="lp-chip"><span aria-hidden>✓</span> Photos are deleted as soon as they&apos;re read</p>
          </div>
          <div className="lp-stage" aria-label="A diary page becoming tonight's plan" role="img">
            <StageHeat />
            <DiaryPage />
            <span className="lp-arrow" aria-hidden>→</span>
            <Plan />
            <div className="lp-pal"><Pal state="grind" size={88} /></div>
          </div>
        </section>

        <section className="lp-section">
          <h2 className="lp-h2">From bag to bed.</h2>
          <ol className="lp-evening">
            <li className="lp-show">
              <Appear className="lp-show-grid">
              <div className="lp-show-text">
                <span className="lp-time">4:30 · Get home</span>
                <h3>Snap the diary, check what Pal read</h3>
                <p className="gp-dim">GrindPal reads the homework and tests and flags what it couldn&apos;t read. Untick anything wrong or fix a date in a tap; only what you confirm is added. Then the photo is deleted.</p>
              </div>
              <div className="lp-show-art"><Plan title="Check what Pal read" confirm /></div>
              </Appear>
            </li>
            <li className="lp-show lp-show-flip">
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
            <li className="lp-show">
              <Appear className="lp-show-grid">
              <div className="lp-show-text">
                <span className="lp-time">7:00 · Work through tonight</span>
                <h3>A focus timer that keeps counting</h3>
                <p className="gp-dim">Tick tasks off and run 25-minute sessions per subject. Close the tab and your time is still counted.</p>
              </div>
              <div className="lp-show-art">
                <div className="lp-timer">
                  <span className="gp-dim">Maths · ex 4B</span>
                  <b>18:42</b>
                  <span className="lp-bar"><i style={{ width: "25%" }} /></span>
                  <span className="gp-dim">1h 05m on Maths this week</span>
                </div>
              </div>
              </Appear>
            </li>
            <li className="lp-show lp-show-flip">
              <Appear className="lp-show-grid">
              <div className="lp-show-text">
                <span className="lp-time">Before exams</span>
                <h3>Practice tests on your weak topics</h3>
                <p className="gp-dim">Timed tests with explanations, and flashcards that come back right before you&apos;d forget. Compare study time with friends, never your notes or grades.</p>
              </div>
              <div className="lp-show-art">
                <div className="lp-card-q">
                  <span className="gp-dim">Chem · ch 5 · 3 of 10</span>
                  <b>What is the charge on a chloride ion?</b>
                  <span className="lp-ans">1−</span>
                </div>
              </div>
              </Appear>
            </li>
          </ol>
        </section>

        <section className="lp-cta">
          <Pal state="celebrate" size={120} />
          <h2 className="lp-h2">Ready when your homework is.</h2>
          <Link href="/signup" className="gp-btn gp-primary lp-btn-lg">Scan my diary</Link>
        </section>
      </main>
      <footer className="gp-top gp-note lp-foot">GrindPal · made for the GlenTech hackathon</footer>
    </div>
  );
}
