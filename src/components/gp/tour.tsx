"use client";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Pal, type PalState } from "./pal";

/**
 * Guided tour: walks through every page and spotlights each feature on the real screen.
 * Steps find their target by a CSS selector or by a heading's text, so pages need no special markup.
 */
type Step = { path: string; sel?: string; text?: string; title: string; body: string; quick?: boolean; welcome?: boolean };

const ALL: Step[] = [
  { path: "/dashboard", welcome: true, quick: true, title: "Welcome to GrindPal", body: "Your school diary in, tonight's plan out. Take the 1-minute tour of the essentials, or the full tour of every feature." },
  { path: "/dashboard", sel: ".goal-strip", quick: true, title: "Today's goal", body: "Always one next step. Follow the four steps (set up, add homework, do tonight, review) and the button takes you there." },
  { path: "/dashboard", sel: ".db-hero", quick: true, title: "Tonight at a glance", body: "Everything due soon, in the order to do it. Tick a task here when it's done (there's an undo), or press Start tonight to go one at a time." },
  { path: "/dashboard", sel: ".gp-dock", quick: true, title: "Getting around", body: "Today, Tonight, Study and Focus live in this pill. Menu opens every other page. On a phone, swipe from the left edge; on a computer, rest the mouse on the left edge." },
  { path: "/dashboard", sel: ".gp-top-end", title: "Ask Pal", body: "Stuck on a topic? Ask Pal from any page. It explains, quizzes you, or makes flashcards. It won't do your homework for you." },
  { path: "/dashboard", text: "Type it instead", title: "No photo? Type it", body: "Something set in class you didn't write down? Type it, pick the subject, and it joins tonight's plan." },
  { path: "/dashboard", sel: "aside.c4", title: "Next exam and streak", body: "Days to your next exam (tap for its revision plan) and your study streak." },
  { path: "/dashboard", text: "Time per subject", title: "Time per subject", body: "How much you've studied each subject this week against its target. Tap a subject to change its target." },
  { path: "/dashboard", text: "Heads up", title: "Heads up", body: "Pal spots crunches before they happen: three things due the same day, or a subject that's had no time." },
  { path: "/work", text: "What was set", title: "My work", body: "Every homework, test and deadline in one list, grouped by when it's due. Tick to mark done, tick again for not done, or edit and delete." },
  { path: "/diary", sel: ".diary-snap", quick: true, title: "Snap your diary", body: "Take a photo of today's diary page, or type it underneath. Old pages work too. The photo is deleted right after reading." },
  { path: "/diary", text: "What happens next", title: "Check before it's saved", body: "Pal reads it and works out due dates from your timetable. Simple lines like \"Physics: worksheet by Fri\" are read without AI. You untick anything wrong, then add it." },
  { path: "/tonight", sel: ".t.hero", quick: true, title: "One task at a time", body: "Tonight walks you through each task with a timer. Start with just 10 minutes; you can stop after that." },
  { path: "/tonight", text: "Up next", title: "What's next", body: "Your list for tonight, ticking itself off as you finish." },
  { path: "/tonight", text: "Too much tonight?", title: "Too much tonight?", body: "One tap moves anything not due tomorrow to your next free evening. Plain rules, no AI." },
  { path: "/tonight", text: "Tonight so far", title: "Recall and breaks", body: "After each task: a two-minute recall (write what you'd forget), then a 5-minute break before the next one." },
  { path: "/focus", sel: ".t.hero", quick: true, title: "Focus timer", body: "25 minutes, your own length, or a short or long break. Every minute counts even if you stop early; breaks don't count as study." },
  { path: "/focus", text: "+ New task", title: "Add a task or goal here", body: "Need something to work on? Add a task (it's picked for this session) or a goal, without leaving the timer." },
  { path: "/learn", sel: ".st-mode", quick: true, title: "Ways to study", body: "Practice tests on weak topics, flashcards that return right before you'd forget, notes, Teach Pal, and Exam technique: decode any question's command word and marks." },
  { path: "/learn", sel: ".c9.t.hero", title: "Your study panel", body: "In Notes, pick a subject and topic, then make flashcards. \"Term: meaning\" lines become cards with no AI at all." },
  { path: "/papers", text: "Past papers", title: "Past papers", body: "Sit a past paper timed, like the real exam. Mark it, log where you lost marks, and add the board's grade thresholds to see your grade and how many marks you need for the next one." },
  { path: "/schedule", sel: "[aria-label=\"This week's timetable\"]", title: "Your week", body: "Your timetable for the week. Lessons with homework due show in orange. Tap a lesson to see that day." },
  { path: "/schedule", text: "Homework calendar", title: "Homework calendar", body: "Tap any day to see its classes and what's due." },
  { path: "/schedule", sel: "#exams", title: "Exams", body: "Add, edit or delete tests. Each one gets a revision plan, weakest topics first." },
  { path: "/subjects", sel: "article.t", title: "Subjects and topics", body: "Each subject's study time, homework and quiz average. Tap a topic to mark it not yet, shaky or solid." },
  { path: "/goals", text: "New goal", title: "Goals that track themselves", body: "Pick study time, homework or quiz score. Progress fills in from what you already do." },
  { path: "/progress", text: "Minutes studied per day", title: "Progress", body: "Study time by day and subject, quiz trends, and below: your marks and predicted grades." },
  { path: "/play", text: "Today's missions", title: "Missions", body: "Small daily goals that pay XP and coins. Claim them here." },
  { path: "/play", text: "Exam bosses", title: "Exam bosses", body: "Every exam is a boss. Quizzes and focus time in that subject do damage. Beat it before exam day." },
  { path: "/friends", text: "Leaderboard", title: "Friends", body: "Compare totals with friends using a friend code. They never see your tasks, notes or marks." },
  { path: "/settings", text: "Profile picture", title: "Your profile picture", body: "Pick Pal's mood and a colour for your picture. No photos are ever uploaded, so nobody sees your face." },
  { path: "/settings", text: "Your data", title: "Settings", body: "Link a parent or teacher, edit exams, change your password, download your data, or replay this tour." },
  { path: "/about", sel: ".about-row", title: "Where the AI is", body: "Every feature, whether it uses AI or plain rules, and what it can get wrong. AI answers always say they can make mistakes." },
];
const QUICK = ALL.filter((x) => x.quick);
const PAGE: Record<string, { name: string; pal: PalState }> = {
  "/dashboard": { name: "Today", pal: "welcome" }, "/work": { name: "My work", pal: "grind" }, "/diary": { name: "Diary", pal: "thinking" },
  "/tonight": { name: "Tonight", pal: "focus" }, "/focus": { name: "Focus", pal: "focus" }, "/learn": { name: "Study", pal: "thinking" },
  "/schedule": { name: "Planner", pal: "grind" }, "/subjects": { name: "Subjects", pal: "proud" }, "/goals": { name: "Goals", pal: "hyped" },
  "/progress": { name: "Progress", pal: "proud" }, "/play": { name: "Pal & rewards", pal: "celebrate" }, "/friends": { name: "Friends", pal: "love" },
  "/settings": { name: "Settings", pal: "idle" }, "/papers": { name: "Past papers", pal: "focus" }, "/about": { name: "How it works", pal: "thinking" },
};
const MODE = "gp_tour_mode";

const DONE = "gp_tour_done";
const AT = "gp_tour_step";
const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string | null) => {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {}
};

function findTarget(s: Step): Element | null {
  if (s.welcome) return null;
  if (s.sel) return document.querySelector(`${s.sel}:not([aria-hidden="true"])`);
  if (!s.text) return null;
  const hit = [...document.querySelectorAll("main h1, main h2, main h3, main b, main button")].find((e) => e.textContent?.trim().startsWith(s.text!));
  return hit ? hit.closest(".t, section, form, aside, .fx") ?? hit : null;
}

export function Tour() {
  const router = useRouter();
  const path = usePathname();
  const [step, setStep] = useState<number | null>(null);
  const [mode, setModeState] = useState<"quick" | "full">("quick");
  const STEPS = mode === "quick" ? QUICK : ALL;
  const setMode = (m: "quick" | "full") => (write(MODE, m), setModeState(m));
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [missing, setMissing] = useState(false);

  // Start: first visit to Today, or ?tour=1 (Settings → Show the tour again). Resume mid-tour across pages.
  useEffect(() => {
    const f = requestAnimationFrame(() => {
      const saved = read(AT);
      if (read(MODE) === "full") setModeState("full");
      if (saved !== null) return setStep(Number(saved) || 0);
      if (location.search.includes("tour=1") || (path === "/dashboard" && read(DONE) !== "1")) setStep(0);
    });
    return () => cancelAnimationFrame(f);
  }, [path]);

  const s = step === null ? null : STEPS[step] ?? null;

  // Go to the step's page, then wait for its feature to appear and spotlight it.
  useEffect(() => {
    if (!s) return;
    write(AT, String(step));
    if (s.welcome) return; // the welcome card shows wherever you are; the spotlight is cleared on cleanup
    if (!path.startsWith(s.path)) {
      router.push(s.path);
      return;
    }
    let tries = 0;
    let raf = 0;
    let el: Element | null = null;
    // Pages swap loading placeholders for real content: if our element left the page, find it again.
    const measure = () => {
      if (el && !el.isConnected) el = findTarget(s);
      if (el) setRect(el.getBoundingClientRect());
    };
    const poll = setInterval(() => {
      el = findTarget(s);
      tries++;
      if (el) {
        clearInterval(poll);
        setMissing(false);
        el.scrollIntoView({ block: "center", behavior: "smooth" });
        const track = () => (measure(), (raf = requestAnimationFrame(track)));
        track();
      } else if (tries > 25) {
        clearInterval(poll);
        setRect(null);
        setMissing(true);
      }
    }, 150);
    return () => (clearInterval(poll), cancelAnimationFrame(raf), setRect(null));
  }, [s, step, path, router]);

  const finish = useCallback(() => {
    write(AT, null);
    write(MODE, null);
    write(DONE, "1");
    setStep(null);
    setRect(null);
  }, []);

  useEffect(() => {
    if (step === null) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
      if (e.key === "ArrowRight") setStep((n) => (n === null ? n : Math.min(STEPS.length - 1, n + 1)));
      if (e.key === "ArrowLeft") setStep((n) => (n === null ? n : Math.max(0, n - 1)));
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [step, finish, STEPS.length]);

  if (!s || step === null) return null;
  const last = step === STEPS.length - 1;
  const pad = 8;
  const vw = typeof window === "undefined" ? 1200 : window.innerWidth;
  const vh = typeof window === "undefined" ? 800 : window.innerHeight;
  const phone = vw <= 720;
  // Card goes below the spotlight, else above, else beside it; if nothing fits (or on a phone), a bottom sheet.
  const W = 380, H = 240, gap = pad + 12;
  let cardStyle: React.CSSProperties | null = null;
  if (rect && !phone) {
    const x = Math.min(Math.max(16, rect.left), vw - W - 16);
    if (rect.bottom + gap + H < vh) cardStyle = { top: rect.bottom + gap, left: x };
    else if (rect.top - gap - H > 0) cardStyle = { top: rect.top - gap - H, left: x };
    else if (rect.right + gap + W < vw) cardStyle = { top: Math.min(Math.max(16, rect.top), vh - H - 16), left: rect.right + gap };
    else if (rect.left - gap - W > 0) cardStyle = { top: Math.min(Math.max(16, rect.top), vh - H - 16), left: rect.left - gap - W };
  }

  return (
    <div className="gp-tour2" role="dialog" aria-modal="true" aria-label={`Tour, step ${step + 1} of ${STEPS.length}: ${s.title}`}>
      {rect ? (
        <div className="gp-tour2-spot" style={{ top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }} />
      ) : (
        <div className="gp-tour2-dim" />
      )}
      <div className={`gp-tour2-card${cardStyle ? "" : " sheet"}`} style={cardStyle ?? undefined} key={step}>
        <div className="fx sp">
          <span className="fx" style={{ gap: 6 }}>
            {!s.welcome && <span className="tag">{PAGE[s.path]?.name ?? "GrindPal"}</span>}
            <span className="sm dm">{s.welcome ? "Quick start" : `${step} of ${STEPS.length - 1}`}</span>
          </span>
          <button type="button" className="copy" onClick={finish}>Skip tour</button>
        </div>
        <div className="tour-body">
          <Pal state={s.welcome ? "welcome" : PAGE[s.path]?.pal ?? "idle"} size={s.welcome ? 84 : 56} />
          <div className="st" style={{ gap: 6, minWidth: 0 }}>
            <b style={{ fontSize: s.welcome ? 22 : 18, letterSpacing: "-0.01em" }}>{s.title}</b>
            <p className="sm dm" style={{ lineHeight: 1.55 }}>{s.body}</p>
          </div>
        </div>
        {s.welcome ? (
          <div className="st" style={{ gap: 8 }}>
            <button type="button" className="tour-choice" data-main onClick={() => (setMode("quick"), setStep(1))}>
              <b>1-minute tour</b><span className="sm">The {QUICK.length - 1} things you&apos;ll use every day</span>
            </button>
            <button type="button" className="tour-choice" onClick={() => (setMode("full"), setStep(1))}>
              <b>Full tour</b><span className="sm dm">Every feature, {ALL.length - 1} stops, about 4 minutes</span>
            </button>
          </div>
        ) : (
          <>
            {missing && <p className="sm" style={{ color: "var(--orange)" }}>This part fills in once you&apos;ve added some homework. Carry on and come back to it.</p>}
            {!rect && !missing && <p className="sm dm" aria-live="polite">Taking you to {PAGE[s.path]?.name ?? "the page"}…</p>}
            <div className="tour-dots" aria-hidden>
              {STEPS.slice(1).map((_, i) => <i key={i} data-on={i + 1 === step || undefined} data-past={i + 1 < step || undefined} />)}
            </div>
            <div className="fx sp">
              <button type="button" className="btn" style={{ minHeight: 44 }} onClick={() => setStep(step - 1)}>Back</button>
              <button type="button" className="btn pri" style={{ minHeight: 44 }} onClick={() => (last ? finish() : setStep(step + 1))}>
                {last ? "Finish" : STEPS[step + 1] && STEPS[step + 1].path !== s.path ? `Next: ${PAGE[STEPS[step + 1].path]?.name ?? "next"}` : "Next"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
