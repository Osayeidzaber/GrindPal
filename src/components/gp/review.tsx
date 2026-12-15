"use client";
import { useReducedMotion } from "@/components/gp/reduce-motion";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";
import { fmtMin, useApi } from "@/lib/client";
import { downloadWrappedPng, getWrappedVariant, hashInt, type WrappedData } from "@/lib/wrapped-card";
import { Pal, type PalState } from "./pal";

type Progress = {
  today: string;
  daily: { date: string; studyMinutes: number; tasksDone: number }[];
  bySubject: { subject: { id: string; name: string; color: string }; studyMinutes: number; tasksDone: number }[];
  quizScores: { date: string; percent: number }[];
  totals: { studyMinutesThisWeek: number; tasksDoneThisWeek: number; streakDays: number };
};
type Slide = { key: string; bg: string; pal: PalState; kicker: string; big: string; line: string; board?: Row[] };
type Row = { nickname: string; isMe: boolean; points: number; homeworkDone: number; studyMinutes: number };
type Board = { board: Row[] };
type GameSummary = { player: { nickname: string; level: number; rank: string; coins: number; streak: number } };

const wd = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString("en", { weekday: "long" });
const SLIDE_MS = 5000;

/** Builds the story from the last 14 days. Plain rules: every line is a real number from your data. */
function buildWrappedData(p: Progress, friends?: Board | null, game?: GameSummary | null): WrappedData {
  const week = p.daily.slice(-7);
  const prev = p.daily.slice(-14, -7);
  const minsThisWeek = week.reduce((s, d) => s + d.studyMinutes, 0);
  const minsLastWeek = prev.reduce((s, d) => s + d.studyMinutes, 0);
  const best = [...week].sort((a, b) => b.studyMinutes - a.studyMinutes)[0];
  const top = [...p.bySubject].sort((a, b) => b.studyMinutes - a.studyMinutes)[0];
  const quiet = p.bySubject.find((s) => s.studyMinutes === 0);
  const quizzes = p.quizScores.filter((q) => week.some((d) => d.date === q.date));
  const quizAvg = quizzes.length ? Math.round(quizzes.reduce((s, q) => s + q.percent, 0) / quizzes.length) : null;
  const tasksDone = week.reduce((s, d) => s + d.tasksDone, 0);
  const activeDays = week.filter((d) => d.studyMinutes || d.tasksDone).length;
  const board = friends?.board ?? [];
  const others = board.filter((r) => !r.isMe);
  const friendRank = others.length ? board.findIndex((r) => r.isMe) + 1 : null;
  const weekLabel = week[0]
    ? `${new Date(`${week[0].date}T12:00:00`).toLocaleDateString("en", { day: "numeric", month: "short" })} – ${new Date(`${week[week.length - 1].date}T12:00:00`).toLocaleDateString("en", { day: "numeric", month: "short" })}`
    : "This week";
  return {
    nickname: game?.player.nickname ?? "Student",
    weekLabel,
    minsThisWeek,
    minsLastWeek,
    tasksDone,
    activeDays,
    streak: game?.player.streak ?? p.totals.streakDays,
    level: game?.player.level ?? 1,
    rank: game?.player.rank ?? "Rookie",
    coins: game?.player.coins ?? 0,
    bestDay: best && best.studyMinutes ? { name: wd(best.date), minutes: best.studyMinutes } : null,
    topSubject: top && top.studyMinutes ? { name: top.subject.name, minutes: top.studyMinutes, color: top.subject.color } : null,
    quietSubject: quiet?.subject.name ?? null,
    quizAvg,
    quizCount: quizzes.length,
    friendRank,
    friendCount: others.length,
    dailyMinutes: week.map((d) => d.studyMinutes),
  };
}

/** Each week gets its own colour wheel turn and its own wording, so no two Wrappeds look or read the same. */
function weekStyle(weekKey: string) {
  const week = Math.floor(Date.parse(weekKey) / 604_800_000) || 0;
  const turn = (week * 137) % 360; // golden-angle steps: next week's colours always land far from this week's
  const pick = (k: string, options: string[]) => options[(week + hashInt(k)) % options.length]; // rotates, never repeats two weeks running
  const shift = (bg: string) => bg.replace(/oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)/, (_, l, c, hue) => `oklch(${l} ${c} ${(Number(hue) + turn) % 360})`);
  return { pick, shift };
}

function slidesFrom(p: Progress, friends?: Board | null, wrapped?: WrappedData | null, seed = 0): Slide[] {
  const out = rawSlides(p, friends, wrapped, seed);
  const { pick, shift } = weekStyle(p.daily.at(-1)?.date ?? "");
  const KICKERS: Record<string, string[]> = {
    time: ["Your week in focus", "Time you put in", "This week, on the clock", "Focus, all added up"],
    best: ["Your best day", "Your strongest day", "The day you showed up most", "Peak day"],
    top: ["Most time went to", "Your main subject", "Where your hours went", "Your desk belonged to"],
    done: ["Homework done", "Ticked off this week", "Tasks cleared", "Done and dusted"],
    quiz: ["Practice quizzes", "Quiz check-in", "How your quizzes went", "Testing yourself"],
    "focus-vs": ["Focus face-off", "Focus vs your friends", "Who sat down longest", "The focus race"],
    end: ["Next week", "Coming up", "Pal's plan for next week", "One thing for next week"],
  };
  return out.map((s) => ({ ...s, bg: shift(s.bg), kicker: KICKERS[s.key] ? pick(s.key, KICKERS[s.key]) : s.kicker }));
}

function rawSlides(p: Progress, friends?: Board | null, wrapped?: WrappedData | null, seed = 0): Slide[] {
  const week = p.daily.slice(-7);
  const prev = p.daily.slice(-14, -7);
  const mins = week.reduce((s, d) => s + d.studyMinutes, 0);
  const before = prev.reduce((s, d) => s + d.studyMinutes, 0);
  const best = [...week].sort((a, b) => b.studyMinutes - a.studyMinutes)[0];
  const top = [...p.bySubject].sort((a, b) => b.studyMinutes - a.studyMinutes)[0];
  const quiet = p.bySubject.filter((s) => s.studyMinutes === 0);
  const quizzes = p.quizScores.filter((q) => week.some((d) => d.date === q.date));
  const avg = quizzes.length ? Math.round(quizzes.reduce((s, q) => s + q.percent, 0) / quizzes.length) : null;
  const done = week.reduce((s, d) => s + d.tasksDone, 0);
  const active = week.filter((d) => d.studyMinutes || d.tasksDone).length;

  const out: Slide[] = [
    {
      key: "time", bg: "oklch(0.42 0.17 315)", pal: mins >= before ? "hyped" : "focus", kicker: "Your week in focus",
      big: fmtMin(mins),
      line: before ? (mins >= before ? `${fmtMin(mins - before)} more than the week before. That's momentum.` : `${fmtMin(before - mins)} less than last week. Fresh week, fresh start.`) : mins ? "Every minute here was timed for real, not guessed." : "No focus sessions yet. One 25-minute session gets this started.",
    },
  ];
  if (best && best.studyMinutes) out.push({ key: "best", bg: "oklch(0.45 0.12 250)", pal: "proud", kicker: "Your best day", big: wd(best.date), line: `${fmtMin(best.studyMinutes)} of focus${best.tasksDone ? ` and ${best.tasksDone} thing${best.tasksDone > 1 ? "s" : ""} ticked off` : ""}.` });
  if (top && top.studyMinutes) out.push({ key: "top", bg: top.subject.color, pal: "grind", kicker: "Most time went to", big: top.subject.name, line: `${fmtMin(top.studyMinutes)} in 2 weeks.${quiet.length ? ` ${quiet[0].subject.name} got none, worth a session?` : " Nothing left out."}` });
  out.push({ key: "done", bg: "oklch(0.5 0.1 170)", pal: done ? "done" : "sleepy", kicker: "Homework done", big: String(done), line: `${active} active day${active === 1 ? "" : "s"} out of 7 · ${p.totals.streakDays}-day streak.` });
  if (avg !== null) out.push({ key: "quiz", bg: "oklch(0.5 0.15 350)", pal: avg >= 70 ? "celebrate" : "thinking", kicker: "Practice quizzes", big: `${avg}%`, line: `Average across ${quizzes.length} quiz${quizzes.length > 1 ? "zes" : ""} this week.` });
  if (friends) out.push(...friendSlides(friends.board, mins));
  if (wrapped) {
    const v = getWrappedVariant(wrapped, seed);
    out.push({
      key: `archetype-${v.edition}`,
      bg: v.theme.bg2,
      pal: "celebrate",
      kicker: `Your study persona · #${v.edition.toLocaleString()} of ${v.total.toLocaleString()}`,
      big: v.archetype.title,
      line: `${v.headline} ${v.comparison}`,
    });
  }
  out.push({
    key: "end", bg: "oklch(0.3 0.08 300)", pal: "love", kicker: "Next week",
    big: quiet[0] ? `Start with ${quiet[0].subject.name}` : mins < 120 ? "Aim for 20 a day" : "Keep the rhythm",
    line: quiet[0] ? "It's had the least time. One 25-minute session moves it." : mins < 120 ? "Twenty minutes a day beats one panicked night." : "Same time, same place. Habits do the heavy lifting.",
  });
  return out;
}

/** "You vs your friends" slides from the 7-day friends leaderboard (totals only, never anyone's tasks). */
function friendSlides(board: Row[], myMins: number): Slide[] {
  const others = board.filter((r) => !r.isMe);
  if (!others.length) return [{ key: "friends", bg: "oklch(0.42 0.12 200)", pal: "love", kicker: "You vs your friends", big: "Solo week", line: "Add a friend in Friends and next week's Wrapped puts you side by side." }];
  const rank = board.findIndex((r) => r.isMe) + 1;
  const mostFocus = [...others].sort((a, b) => b.studyMinutes - a.studyMinutes)[0];
  const gap = mostFocus.studyMinutes - myMins;
  return [
    {
      key: "rank", bg: "oklch(0.45 0.14 160)", pal: rank === 1 ? "celebrate" : "grind", kicker: `Points vs ${others.length} friend${others.length > 1 ? "s" : ""}`,
      big: rank === 1 ? "#1" : `#${rank} of ${board.length}`,
      line: rank === 1 ? "Top of your friends this week. Everyone's chasing you now." : `${board[0].nickname} leads with ${board[0].points} points. You're ${board[0].points - board[rank - 1].points} behind.`,
      board: board.slice(0, 4),
    },
    {
      key: "focus-vs", bg: "oklch(0.42 0.15 265)", pal: gap <= 0 ? "proud" : "focus", kicker: "Focus face-off",
      big: gap <= 0 ? "Most focused" : fmtMin(gap),
      line: gap <= 0 ? `You out-focused every friend this week with ${fmtMin(myMins)}.` : `That's how far ${mostFocus.nickname} (${fmtMin(mostFocus.studyMinutes)}) is ahead of you on focus time.`,
    },
  ];
}

/** Sunday after 5 pm, or Monday, until seen: the week's Wrapped pops up once on the dashboard. */
const SEEN = "gp_wrapped_seen";
function weekKey(d: Date) {
  const s = new Date(d);
  s.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // Monday of this week
  if (d.getDay() === 1) s.setDate(s.getDate() - 7); // Monday shows the week that just ended
  return s.toDateString();
}
export function WrappedAuto() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const now = new Date();
    const due = (now.getDay() === 0 && now.getHours() >= 17) || now.getDay() === 1;
    if (!due || localStorage.getItem(SEEN) === weekKey(now)) return;
    const t = setTimeout(() => setOpen(true), 1200); // let the dashboard land first
    return () => clearTimeout(t);
  }, []);
  const close = useCallback(() => {
    localStorage.setItem(SEEN, weekKey(new Date()));
    setOpen(false);
  }, []);
  return open ? createPortal(<Story onClose={close} />, document.body) : null;
}

export function WeekReview() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="gp-btn rv-open" onClick={() => setOpen(true)}>
        Weekly Wrapped
      </button>
      {open && createPortal(<Story onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

function Story({ onClose }: { onClose: () => void }) {
  const { data, error } = useApi<Progress>("/api/progress?days=14");
  const friends = useApi<Board>("/api/leaderboard?days=7");
  const game = useApi<GameSummary>("/api/game", "POST");
  const [i, setI] = useState(0);
  const [seed, setSeed] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduce = useReducedMotion();
  const wrapped = data ? buildWrappedData(data, friends.data, game.data) : null;
  const variant = wrapped ? getWrappedVariant(wrapped, seed) : null;
  const slides = data && (friends.data || friends.error) ? slidesFrom(data, friends.data, wrapped, seed) : [];
  const n = slides.length;

  const next = useCallback(() => (!n ? undefined : i < n - 1 ? setI(i + 1) : onClose()), [i, n, onClose]);
  const back = useCallback(() => setI((x) => Math.max(0, x - 1)), []);

  useEffect(() => {
    if (!n || paused) return;
    const t = setTimeout(next, SLIDE_MS);
    return () => clearTimeout(t);
  }, [i, n, paused, next]);
  // Focus moves into the dialog, stays there on Tab, and returns to the opener on close.
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    box.current?.focus();
    return () => opener?.focus();
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Tab" && box.current) {
        const f = [...box.current.querySelectorAll<HTMLElement>("button, [href], [tabindex]:not([tabindex='-1'])")];
        if (!f.length) return e.preventDefault();
        const [first, last] = [f[0], f[f.length - 1]];
        const to = e.shiftKey ? (document.activeElement === first || document.activeElement === box.current ? last : null) : document.activeElement === last ? first : null;
        if (to) {
          e.preventDefault();
          to.focus();
        }
      }
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" || e.key === " ") next();
      if (e.key === "ArrowLeft") back();
    };
    window.addEventListener("keydown", key);
    document.documentElement.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", key);
      document.documentElement.style.overflow = "";
    };
  }, [next, back, onClose]);

  const s = slides[i];
  return (
    <motion.div ref={box} tabIndex={-1} className="gp rv" role="dialog" aria-modal="true" aria-label="Weekly Wrapped"
      initial={{ opacity: 0, scale: reduce ? 1 : 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 320, damping: 32 }}>
      <div className="rv-bars" aria-hidden>
        {slides.map((x, k) => (
          <span key={x.key}>
            <i key={`${x.key}-${i}`} data-state={k < i ? "done" : k === i ? (paused ? "paused" : "run") : undefined} style={{ animationDuration: `${SLIDE_MS}ms` }} />
          </span>
        ))}
      </div>
      <button type="button" className="rv-close" aria-label="Close" onClick={onClose}>✕</button>

      {!slides.length ? (
        <p className="rv-load">{error ?? "Adding up your week…"}</p>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div key={`${s.key}-${seed}`} className="rv-slide" style={{ "--rv": s.bg } as React.CSSProperties}
            initial={{ opacity: 0, y: reduce ? 0 : 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduce ? 0 : -16 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}>
            {variant && (
              <span className="tag" style={{ background: "oklch(0 0 0 / .28)", color: variant.theme.accent }}>
                #{variant.edition.toLocaleString()} of {variant.total.toLocaleString()} · {variant.theme.name} · {variant.pattern}
              </span>
            )}
            <Pal state={s.pal} size={116} />
            <span className="rv-kicker">{s.kicker}</span>
            <motion.b className="rv-big" initial={{ scale: reduce ? 1 : 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 32, delay: 0.08 }}>{s.big}</motion.b>
            <p className="rv-line">{s.line}</p>
            {s.board && (
              <ol className="rv-board">
                {s.board.map((r, k) => (
                  <motion.li key={r.nickname + k} data-me={r.isMe || undefined} initial={{ opacity: 0, x: reduce ? 0 : -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.25 + k * 0.08 }}>
                    <span>{k + 1}</span><b>{r.isMe ? "You" : r.nickname}</b>
                    <i style={{ width: `${Math.max(6, (100 * r.points) / Math.max(1, s.board![0].points))}%` }} />
                    <em>{r.points}</em>
                  </motion.li>
                ))}
              </ol>
            )}
          </motion.div>
        </AnimatePresence>
      )}

      {/* Tap zones like a story: left third goes back, the rest goes forward. Hold to pause. */}
      <button type="button" className="rv-zone rv-left" aria-label="Previous" onClick={back}
        onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} onPointerLeave={() => setPaused(false)} />
      <button type="button" className="rv-zone rv-right" aria-label="Next" onClick={next}
        onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} onPointerLeave={() => setPaused(false)} />

      {wrapped && variant && (
        <div
          className="fx"
          style={{ position: "fixed", bottom: "calc(24px + env(safe-area-inset-bottom))", left: "50%", transform: "translateX(-50%)", zIndex: 12, gap: 10, flexWrap: "nowrap" }}
          onPointerDown={() => setPaused(true)}
          onPointerUp={() => setPaused(false)}
        >
          <button type="button" className="btn" style={{ background: "oklch(0.18 0.01 285 / .88)", backdropFilter: "blur(12px)" }} onClick={() => setSeed((x) => x + 1)}>
            Shuffle vibe ({variant.theme.name})
          </button>
          <button type="button" className="btn pri" onClick={() => downloadWrappedPng(wrapped, seed)}>
            Download PNG
          </button>
        </div>
      )}
    </motion.div>
  );
}
