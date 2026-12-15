import "../landing.css";
import "../landing2.css";
import Link from "next/link";
import { BrandLogo } from "@/components/gp/brand";

export const metadata = { title: "How GrindPal works · GrindPal", description: "Where GrindPal uses AI, where it uses plain rules, what it can get wrong, and who made the parts we didn't." };

/**
 * Honest AI disclosure and credits (hackathon guide: "every team member must be able to explain where the AI part is
 * and how it works", "live AI responses must tell users that AI can make mistakes", "credit any code, images or sounds
 * you did not create").
 */
const FEATURES: { name: string; kind: "AI" | "Rules" | "Rules first, then AI"; where: string; how: string; limits: string }[] = [
  { name: "Diary reader", kind: "Rules first, then AI", where: "Diary", how: "Typed lines like \"Physics: worksheet by Fri\" are read by our own rules. Anything else (or a photo) goes to an AI model that lists the homework and tests. Due dates are then worked out by rules from your timetable, not by the AI.", limits: "Messy handwriting can be misread. Nothing is saved until you check every item." },
  { name: "Tonight's plan", kind: "Rules", where: "Today, Tonight", how: "Sorts what's due by date and size, starts with 10 minutes, and moves extra work to free evenings (\"Too much tonight?\").", limits: "Only knows the work you've added." },
  { name: "Exam revision plan", kind: "Rules first, then AI", where: "Exam pages", how: "Your topics are ranked weakest-first by rules (quiz mistakes, then topics you haven't covered). The AI only writes the day-by-day wording around that order.", limits: "The daily plan is a suggestion. Your teacher's advice comes first." },
  { name: "Quiz maker (and Hard mode)", kind: "AI", where: "Study → Practice test, Tonight", how: "An AI model writes multiple-choice questions for a subject or topic. Hard mode asks harder questions with 25 seconds each instead of 60. Marking is done by our code, not the AI.", limits: "A question or answer can be wrong. Each one shows an explanation you can check." },
  { name: "Note summariser", kind: "AI", where: "Study → Notes", how: "Turns your own note into key points and key terms.", limits: "Can leave things out. It only uses what's in your note." },
  { name: "Flashcard maker", kind: "Rules first, then AI", where: "Study → Notes", how: "Lines written as \"term: meaning\" become cards with no AI. Otherwise an AI model makes cards for the subject and topic you pick. You choose which cards to keep.", limits: "Check each card before keeping it." },
  { name: "Ask Pal (study buddy)", kind: "Rules first, then AI", where: "Ask Pal, top bar", how: "Greetings and thanks are answered by rules. Real questions go to an AI model that explains and guides; it won't do your homework for you.", limits: "Can be wrong or out of date. Every answer says so." },
  { name: "Teach Pal", kind: "Rules first, then AI", where: "Study → Teach Pal", how: "Your explanation is always marked first by plain rules (no AI): matched against your notes and flashcards on that topic, or against the topic's key words if you have none. Only if you press \"Second opinion from AI\" does an AI model read it and list what you missed.", limits: "Word matching can miss an answer said in different words." },
  { name: "Say it out loud (speech to text)", kind: "AI", where: "Teach Pal, Ask Pal", how: "Your voice is recorded, sent to our server and turned into text by OpenAI Whisper (free on Groq), with Google Gemini as a backup; if both fail, your browser's own speech recognition is used. The recording is not kept. Nothing is sent until you press Check or Send; then Teach Pal marks how much of the topic you remembered.", limits: "Needs a microphone and a quiet room; uses one AI call from your daily allowance; names and formulas can be misheard, so read the text before checking." },
  { name: "Multi-page diary scan", kind: "AI", where: "Diary", how: "Take several photos in a row; up to 6 pages go to the AI in one request, more go in turns, and everything comes back as one list for you to confirm.", limits: "Blurry or cut-off pages are listed as not read. Nothing is added until you confirm." },
  { name: "Pal's tips", kind: "Rules", where: "Desktop app pages (Pal in the bottom-left corner)", how: "Picked from 130+ tips we wrote and checked, matched to the page you're on and the time of day. At most 4 a day, never while you type or scroll; tap Pal for one any time.", limits: "General study tips, not medical advice." },
  { name: "Past papers", kind: "Rules", where: "Past papers", how: "Times your paper like the real exam, adds up the marks you lose by topic, and turns your score into a grade using the thresholds you copy from the board's table.", limits: "It never guesses thresholds: without them it shows a percentage only." },
  { name: "Exam technique (question decoder)", kind: "Rules", where: "Study → Exam technique", how: "Finds the command word and the marks in a question you paste, then says what a full-mark answer needs. The trainer quizzes you on what each command word means.", limits: "A general guide in our own words; your board's official command-word list is the final say." },
  { name: "Pal's lines and Heads up", kind: "Rules", where: "Everywhere Pal talks", how: "Written from rules about your real numbers (streak, what's due, subjects with no time). No AI, so they're instant and never made up.", limits: "Simple by design." },
];

export default function About() {
  return (
    <div className="gp lp lp2">
      <header className="lp2-nav">
        <BrandLogo href="/" />
        <div className="lp2-nav-end">
          <Link href="/dashboard" className="lp2-link">Open the app</Link>
        </div>
      </header>
      <main>
        <section className="lp2-sec" style={{ paddingTop: 64 }}>
          <h1 className="lp2-h2">How GrindPal works</h1>
          <p className="lp2-lede" style={{ maxWidth: "52ch" }}>Where we use AI, where we use plain rules, what each can get wrong, and the parts other people made.</p>

          <dl className="t ab-qa">
            <div className="row"><dt>Does Pal use AI for everything?</dt><dd className="sm dm">No. If a rule can do the job, a rule does it. AI is only called when it adds something, and the same request is never paid for twice (answers are cached).</dd></div>
            <div className="row"><dt>Does anything get saved without me checking?</dt><dd className="sm dm">No. AI drafts (diary items, flashcards) are shown to you first. Nothing is saved until you confirm it.</dd></div>
            <div className="row"><dt>Can the AI be wrong?</dt><dd className="sm dm">Yes. Every AI answer is labelled. Check anything important with your teacher or textbook.</dd></div>
          </dl>

          <h2 style={{ fontSize: 28, margin: "24px 0 0" }}>Every feature, and what powers it</h2>
          <div className="st" style={{ gap: 12 }}>
            {FEATURES.map((f) => (
              <div key={f.name} className="t about-row">
                <div className="st" style={{ gap: 4 }}>
                  <div className="fx"><b>{f.name}</b><span className="tag" data-kind={f.kind}>{f.kind}</span></div>
                  <span className="sm dm">{f.where}</span>
                </div>
                <p className="sm">{f.how}</p>
                <p className="sm dm"><b>Limits:</b> {f.limits}</p>
              </div>
            ))}
          </div>

          <div className="g a start" style={{ marginTop: 24 }}>
          <div className="c4 t">
          <h2>Keeping AI use small</h2>
          <ul className="about-list">
            <li>Each student has a daily AI allowance and a short pause between AI requests.</li>
            <li>The same question, note or diary page gets the saved answer instead of a new AI call. Spacing and capital letters don&apos;t count as a new question.</li>
            <li>Bundled single-call responses: one quiz call includes explanations for all 4 options; one note summary includes starter flashcards &amp; self-check questions; one notebook scan returns notes, key points and cards together.</li>
            <li>Inputs that are too short to be useful are refused before reaching the AI.</li>
            <li>AI models used: free tiers of Google Gemini, Groq, OpenRouter and similar providers. If one is busy, the next one is tried.</li>
          </ul>

          </div>
          <div className="c4 t">
          <h2>Your data</h2>
          <ul className="about-list">
            <li>Use a nickname, not your real name.</li>
            <li>Diary photos are deleted as soon as they&apos;ve been read. You can also just type your homework instead.</li>
            <li>Parents and teachers only see totals (study time, homework done, test dates), and only after you give them a one-time code.</li>
            <li>Friends see points and study time, never your tasks, notes or marks.</li>
            <li>Settings → Download my data gives you everything; Delete my account removes it all.</li>
            <li>Study tips here are general and simple. GrindPal doesn&apos;t give medical advice.</li>
          </ul>

          </div>
          <div className="c4 t">
          <h2 id="credits">Credits</h2>
          <p className="sm">Made by <a href="https://zaber.tech" target="_blank" rel="noopener noreferrer">zaber.tech</a></p>
          <p className="sm dm">Parts of GrindPal we didn&apos;t make ourselves (several adapted from their free, open-source versions):</p>
          <ul className="about-list">
            <li>UI components adapted from <a href="https://reactbits.dev" target="_blank" rel="noopener noreferrer">React Bits</a>, <a href="https://www.cult-ui.com" target="_blank" rel="noopener noreferrer">Cult UI</a> and <a href="https://magicui.design" target="_blank" rel="noopener noreferrer">Magic UI</a>.</li>
            <li>Icons by <a href="https://hugeicons.com" target="_blank" rel="noopener noreferrer">Hugeicons</a>.</li>
            <li>Fonts: Geist (Vercel) and Nunito (Google Fonts), both under the SIL Open Font License.</li>
            <li>Built with Next.js, React, Supabase, Motion and auto-animate (FormKit).</li>
            <li>AI coding assistants helped write and explain parts of the code.</li>
          </ul>
          </div>
          </div>
        </section>
      </main>
    </div>
  );
}
