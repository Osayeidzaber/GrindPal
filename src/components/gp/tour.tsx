"use client";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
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
  { path: "/dashboard", sel: ".gp-dock", quick: true, title: "Getting around", body: "Today, Work, Learning and Progress live in this bar. Menu opens every other page. On a phone, swipe from the left edge; on a computer, rest the mouse on the left edge." },
  { path: "/dashboard", sel: ".gp-top-end", title: "Ask Pal", body: "Stuck on a topic? Ask Pal from any page. It explains, quizzes you, or makes flashcards. It won't do your homework for you." },
  { path: "/dashboard", text: "Type it instead", title: "No photo? Type it", body: "Something set in class you didn't write down? Type it (or tap the mic and say it), pick the subject, and it joins tonight's plan." },
  { path: "/dashboard", sel: "aside.c4", title: "Next exam and streak", body: "Days to your next exam (tap for its revision plan) and your study streak." },
  { path: "/dashboard", text: "Time per subject", title: "Time per subject", body: "How much you've studied each subject this week against its target. Tap a subject to change its target." },
  { path: "/dashboard", text: "Heads up", title: "Heads up", body: "Pal spots crunches before they happen: three things due the same day, or a subject that's had no time." },
  { path: "/work", sel: "[aria-label=\"Your work\"]", title: "My work", body: "Every homework, test and deadline in one list, grouped by when it's due. Tick to mark done, tick again for not done, or edit and delete." },
  { path: "/diary", sel: ".diary-snap", quick: true, title: "Snap your diary", body: "Snap today's diary pages (take as many as you need, then Done) or add a screenshot of the class chat. You can also type it underneath, or tap the mic and say it. Photos are deleted right after reading." },
  { path: "/diary", text: "What happens next", title: "Check before it's saved", body: "Pal reads it and works out due dates from your timetable. Simple lines like \"Physics: worksheet by Fri\" are read without AI. You untick anything wrong, then add it." },
  { path: "/tonight", sel: ".t.hero", quick: true, title: "One task at a time", body: "Tonight walks you through each task with a timer. Start with just 10 minutes; you can stop after that." },
  { path: "/tonight", text: "Up next", title: "What's next", body: "Your list for tonight, ticking itself off as you finish." },
  { path: "/tonight", text: "Too much tonight?", title: "Too much tonight?", body: "One tap moves anything not due tomorrow to your next free evening. Plain rules, no AI." },
  { path: "/tonight", text: "Tonight so far", title: "Recall and breaks", body: "After each task: a two-minute recall (write what you'd forget), then a 5-minute break before the next one." },
  { path: "/focus", sel: ".t.hero", quick: true, title: "Focus timer", body: "25 minutes, your own length, or a short or long break. Every minute counts even if you stop early; breaks don't count as study." },
  { path: "/focus", text: "+ New task", title: "Add a task or goal here", body: "Need something to work on? Add a task (it's picked for this session) or a goal, without leaving the timer." },
  { path: "/learn", sel: ".lr-tabs", quick: true, title: "Ways to study", body: "Practice tests on weak topics, flashcards that return right before you'd forget, notes, Teach Pal, and Exam technique: decode any question's command word and marks." },
  { path: "/learn", sel: ".c12.t.hero", title: "Your study panel", body: "In Notes, pick a subject and topic, then make flashcards. \"Term: meaning\" lines become cards with no AI at all." },
  { path: "/papers", text: "Past papers", title: "Past papers", body: "Sit a past paper timed, like the real exam. Mark it, log where you lost marks, and add the board's grade thresholds to see your grade and how many marks you need for the next one." },
  { path: "/schedule", sel: "[aria-label=\"This week's timetable\"]", title: "Your week", body: "Your timetable for the week. Lessons with homework due show in orange. Tap a lesson to see that day." },
  { path: "/schedule", text: "Homework calendar", title: "Homework calendar", body: "Tap any day to see its classes and what's due." },
  { path: "/exams", text: "Tests and exams", title: "Exams", body: "Add a test in three taps: subject, when, done. Each one gets a revision plan that starts with your weakest chapters." },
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
  "/tonight": { name: "Tonight", pal: "focus" }, "/focus": { name: "Focus", pal: "focus" }, "/learn": { name: "Learning", pal: "thinking" },
  "/schedule": { name: "Planner", pal: "grind" }, "/subjects": { name: "Subjects", pal: "proud" }, "/goals": { name: "Goals", pal: "hyped" },
  "/progress": { name: "Progress", pal: "proud" }, "/play": { name: "Pal & rewards", pal: "celebrate" }, "/friends": { name: "Friends", pal: "love" },
  "/settings": { name: "Settings", pal: "idle" }, "/exams": { name: "Exams", pal: "focus" }, "/papers": { name: "Past papers", pal: "focus" }, "/about": { name: "How it works", pal: "thinking" },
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

type Box = { top: number; left: number; width: number; height: number };
type Side = "below" | "above" | "right" | "left" | "sheet";

const CARD_H = 260, GAP = 20;
/** Where the card sits relative to the spotlight: below, else above, else beside; else a bottom sheet. */
function pickSide(r: Box): Side {
  const vw = window.innerWidth, vh = window.innerHeight;
  if (vw <= 720) return "sheet";
  if (r.top + r.height + GAP + CARD_H < vh) return "below";
  if (r.top - GAP - CARD_H > 0) return "above";
  // Tall targets: sit beside them on the roomier side (clamped on screen). A centred sheet would cover their main button.
  return vw - (r.left + r.width) >= r.left ? "right" : "left";
}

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
  const [rect, setRect] = useState<Box | null>(null);
  const [missing, setMissing] = useState(false);
  const [settled, setSettled] = useState(false); // card shows once the page has stopped scrolling to the target
  const [side, setSide] = useState<Side | null>(null);
  const lastPath = useRef<string | null>(null); // chosen once per step, so the card never flips while things move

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

  // Go to the step's page, wait for its feature, scroll it to the middle (through Lenis when it's on), then spotlight it.
  // The previous spotlight stays put and glides to the new target: the screen never flashes dark between steps.
  useEffect(() => {
    if (!s) return;
    write(AT, String(step));
    // Same page as the last step: the card stays up and glides to the new spot. New page: hide until it settles.
    const samePage = lastPath.current === s.path;
    lastPath.current = s.welcome ? null : s.path;
    const reset = setTimeout(() => { if (!samePage) { setSettled(false); setSide(null); } }, 0);
    if (s.welcome) {
      const t = setTimeout(() => (setRect(null), setSettled(true)), 0);
      return () => (clearTimeout(reset), clearTimeout(t));
    }
    if (!path.startsWith(s.path)) {
      router.push(s.path);
      return () => clearTimeout(reset);
    }
    let tries = 0;
    let raf = 0;
    let el: Element | null = null;
    let still = 0;
    let prev: Box | null = null;
    let cap: ReturnType<typeof setTimeout> | undefined;
    const track = () => {
      if (el && !el.isConnected) el = findTarget(s);
      if (el) {
        const r = el.getBoundingClientRect();
        const next = { top: Math.round(r.top), left: Math.round(r.left), width: Math.round(r.width), height: Math.round(r.height) };
        const same = prev && Math.abs(prev.top - next.top) < 1 && Math.abs(prev.left - next.left) < 1 && prev.width === next.width && prev.height === next.height;
        if (!same) { setRect(next); still = 0; } else if (++still === 5) { setSettled(true); setSide(pickSide(next)); } // ~5 still frames
        prev = next;
      }
      raf = requestAnimationFrame(track);
    };
    const poll = setInterval(() => {
      el = findTarget(s);
      tries++;
      if (el) {
        clearInterval(poll);
        setMissing(false);
        const r = el.getBoundingClientRect();
        const y = window.scrollY + r.top - Math.max(80, (window.innerHeight - Math.min(r.height, window.innerHeight * 0.6)) / 2);
        const lenis = (window as unknown as { __lenis?: { scrollTo: (t: number, o?: { duration?: number }) => void } }).__lenis;
        if (lenis) lenis.scrollTo(Math.max(0, y), { duration: 0.55 });
        else window.scrollTo({ top: Math.max(0, y), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
        track();
        // Something on the page may keep moving a little (a bobbing Pal, a live timer): show the card by 0.9 s regardless.
        cap = setTimeout(() => { if (prev) { setSettled(true); setSide(pickSide(prev!)); } }, 900);
      } else if (tries > 25) {
        clearInterval(poll);
        setRect(null);
        setMissing(true);
        setSettled(true);
      }
    }, 120);
    return () => (clearTimeout(reset), clearTimeout(cap), clearInterval(poll), cancelAnimationFrame(raf));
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
  // The side is picked once per step (after scrolling settles) and kept, so the card can't flicker between spots.
  const W = 400, H = 260, gap = pad + 12;
  let cardStyle: React.CSSProperties | null = null;
  if (rect && !phone && side && side !== "sheet") {
    const x = Math.min(Math.max(16, rect.left), vw - W - 16);
    const yMid = Math.min(Math.max(16, rect.top), vh - H - 16);
    const pos = side === "below" ? { x, y: rect.top + rect.height + gap } : side === "above" ? { x, y: rect.top - gap - H } : side === "right" ? { x: Math.min(rect.left + rect.width + gap, vw - W - 16), y: yMid } : { x: Math.max(16, rect.left - gap - W), y: yMid };
    cardStyle = { transform: `translate3d(${Math.round(pos.x)}px, ${Math.round(Math.min(Math.max(16, pos.y), vh - H - 16))}px, 0)` };
  }

  return (
    <div className="gp-tour2" role="dialog" aria-modal="true" aria-label={`Tour, step ${step + 1} of ${STEPS.length}: ${s.title}`}>
      {rect ? (
        <div className="gp-tour2-spot" style={{ transform: `translate3d(${rect.left - pad}px, ${rect.top - pad}px, 0)`, width: rect.width + pad * 2, height: rect.height + pad * 2 }} />
      ) : (
        <div className="gp-tour2-dim" />
      )}
      <div className={`gp-tour2-card${cardStyle ? " placed" : " sheet"}`} style={cardStyle ?? undefined} data-ready={settled || s.welcome || undefined}>
        <div className="gp-tour2-inner" key={step}>
        <div className="fx sp">
          <span className="fx" style={{ gap: 8 }}>
            {!s.welcome && <span className="tag">{PAGE[s.path]?.name ?? "GrindPal"}</span>}
            <span className="sm dm">{s.welcome ? "Quick start" : `${step} of ${STEPS.length - 1}`}</span>
          </span>
          <button type="button" className="copy" onClick={finish}>Skip tour</button>
        </div>
        <div className="tour-body">
          <Pal state={s.welcome ? "welcome" : PAGE[s.path]?.pal ?? "idle"} size={s.welcome ? 84 : 56} />
          <div className="st" style={{ gap: 8, minWidth: 0 }}>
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
    </div>
  );
}
