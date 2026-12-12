"use client";
import { haptic } from "./haptic";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { api, useApi } from "@/lib/client";
import SpringCheck from "@/components/rb/SpringCheck";
import { nightOf } from "@/lib/balance";

type Task = {
  id: string; title: string; type: string; notes: string | null; priority: number | null; due_date: string | null; planned_for: string | null; est_minutes: number | null;
  subject_id: string | null; subjects: { name: string; color: string } | null;
};
type Exam = { id: string; title: string; exam_date: string; subjects: { name: string; color: string } | null };
type Slot = { day_of_week: number; start_time: string };
type Subj = { id: string; name: string; color: string; slots: Slot[] };

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const nice = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString("en", { weekday: "long", day: "numeric", month: "short" });
const short = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString("en", { weekday: "short", day: "numeric" });
const spring = { type: "spring", stiffness: 320, damping: 34 } as const;

/**
 * Homework calendar: every scanned or added homework on the day it's DUE (dates worked out from your timetable,
 * e.g. "due next Physics" → the next Physics lesson), plus tests, and the lessons you have that day.
 * Tap a day to see what's due, which lesson it's for, and the night it's planned for.
 */
export function HomeworkCalendar({ subjects }: { subjects: Subj[] }) {
  const tasks = useApi<{ tasks: Task[] }>("/api/tasks?status=open");
  const exams = useApi<{ exams: Exam[] }>("/api/exams");
  const [offset, setOffset] = useState(0);
  const [sel, setSel] = useState<string | null>(null);
  const [dir, setDir] = useState(1);
  const dayRef = useRef<HTMLDivElement>(null);
  // Tap a date: select it and bring its details into view (they sit below the grid on phones).
  const pick = (k: string) => {
    setSel(k);
    requestAnimationFrame(() => dayRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
  };
  // Tick off from the calendar: drop it now, put it back if the save fails.
  const finish = async (t: Task) => {
    if (!tasks.data) return;
    const before = tasks.data;
    tasks.setData({ tasks: before.tasks.filter((x) => x.id !== t.id) });
    try {
      await api(`/api/tasks/${t.id}`, { method: "PATCH", body: { status: "done" } });
      toast.success(`Done: ${t.title}`);
    } catch (e) {
      tasks.setData(before);
      toast.error((e as Error).message);
    }
  };

  if (!tasks.data) return <div className="gp-tile hc" style={{ minHeight: 360 }} aria-busy />;

  const now = new Date();
  const today = iso(now);
  const first = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const start = new Date(first);
  start.setDate(1 - first.getDay()); // back to Sunday
  const cells = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
  const rows = cells[35].getMonth() !== first.getMonth() ? 5 : 6;

  const due = (d: string) => tasks.data!.tasks.filter((t) => t.due_date === d);
  const examsOn = (d: string) => (exams.data?.exams ?? []).filter((e) => e.exam_date === d);
  const lessons = (d: string) => {
    const dow = new Date(`${d}T12:00:00`).getDay();
    return subjects.flatMap((s) => s.slots.filter((x) => x.day_of_week === dow).map((x) => ({ ...s, at: x.start_time.slice(0, 5) }))).sort((a, b) => a.at.localeCompare(b.at));
  };
  const day = sel ?? today;
  const dayDue = due(day);
  const dayExams = examsOn(day);
  const dayLessons = lessons(day);
  const lessonFor = (t: Task) => dayLessons.find((l) => l.id === t.subject_id);
  const month = first.toLocaleDateString("en", { month: "long", year: "numeric" });
  const go = (n: number) => { setDir(n); setOffset((o) => o + n); };

  return (
    <section className="gp-tile hc" aria-labelledby="hc-h">
      <div className="hc-head">
        <h2 id="hc-h" className="gp-title">{month}</h2>
        <div className="hc-nav">
          {offset !== 0 && <button type="button" className="gp-btn hc-today" onClick={() => { setDir(-Math.sign(offset)); setOffset(0); setSel(today); }}>Today</button>}
          <button type="button" className="gp-btn hc-arrow" aria-label="Previous month" onClick={() => go(-1)}>‹</button>
          <button type="button" className="gp-btn hc-arrow" aria-label="Next month" onClick={() => go(1)}>›</button>
        </div>
      </div>

      <div className="hc-wd" aria-hidden>{["S", "M", "T", "W", "T", "F", "S"].map((w, i) => <span key={i}>{w}</span>)}</div>
      <AnimatePresence mode="popLayout" initial={false} custom={dir}>
        <motion.div key={offset} className="hc-grid" role="group" aria-label={month}
          custom={dir} initial={{ opacity: 0, x: 24 * dir }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 * dir }} transition={spring}>
          {cells.slice(0, rows * 7).map((d) => {
            const k = iso(d);
            const list = due(k);
            const ex = examsOn(k);
            const out = d.getMonth() !== first.getMonth();
            const count = list.length + ex.length;
            return (
              <button key={k} type="button" className="hc-cell" aria-pressed={k === day} data-out={out || undefined} data-today={k === today || undefined} data-past={k < today || undefined}
                aria-label={`${nice(k)}: ${list.length} homework due${ex.length ? `, ${ex.length} test` : ""}`} onClick={() => pick(k)}>
                <span className="hc-n">{d.getDate()}</span>
                {count > 0 && <span className="hc-count">{count}</span>}
                <span className="hc-dots">
                  {ex.slice(0, 1).map((e) => <i key={e.id} className="hc-exam" />)}
                  {list.slice(0, 3).map((t) => <i key={t.id} style={{ background: t.subjects?.color ?? "var(--dim)" }} />)}
                  {count > 4 && <small>+{count - 4}</small>}
                </span>
              </button>
            );
          })}
        </motion.div>
      </AnimatePresence>

      <AnimatePresence mode="wait">
        <motion.div ref={dayRef} key={day} className="hc-day" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={spring}>
          <h3>
            {day === today ? "Today" : nice(day)}
            <small className="gp-sub"> · {dayDue.length} homework{dayExams.length ? `, ${dayExams.length} test${dayExams.length > 1 ? "s" : ""}` : ""}{dayDue.length ? ` · about ${dayDue.reduce((m, t) => m + (t.est_minutes ?? 30), 0)} min` : ""}</small>
          </h3>
          {dayExams.map((e) => (
            <Link key={e.id} href={`/exam/${e.id}`} className="hc-item hc-item-exam">
              <i className="hc-exam" /><span><b>{e.title}</b><small>Test{e.subjects ? ` · ${e.subjects.name}` : ""}</small></span><em>Plan</em>
            </Link>
          ))}
          {dayDue.length === 0 && dayExams.length === 0 && <p className="gp-dim hc-none">Nothing due{day === today ? " today" : ""}.</p>}
          {dayDue.map((t) => {
            const l = lessonFor(t);
            const night = nightOf(t, today);
            return (
              <div key={t.id} className="hc-item hc-item-task">
                <i style={{ background: t.subjects?.color ?? "var(--dim)" }} />
                <span>
                  <SpringCheck label={<b>{t.title}</b>} ariaLabel={`Mark ${t.title} done`} checked={false} onChange={(v) => v && (haptic("tap"), finish(t))} fontSize={15} />
                  <span className="hc-meta">
                    <span>{t.subjects?.name ?? "No subject"}</span>
                    {l && <span>Hand in at {l.at}</span>}
                    {night && night !== day && <span>Do it {night === today ? "tonight" : short(night)}</span>}
                    {t.est_minutes && <span>{t.est_minutes} min</span>}
                    {t.type !== "homework" && <span className="hc-type">{t.type}</span>}
                    {t.priority === 1 && <span className="hc-type">Important</span>}
                  </span>
                  {t.notes && <p className="hc-notes">{t.notes}</p>}
                </span>
              </div>
            );
          })}
          {dayLessons.length > 0 && (
            <div className="hc-lessons" aria-label="Lessons this day">
              {dayLessons.map((l, i) => <span key={l.id + i}><i style={{ background: l.color }} />{l.name}<small>{l.at}</small></span>)}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
      <p className="gp-note">Due dates come from your diary scan and your timetable, so &ldquo;due next Physics&rdquo; lands on your next Physics lesson.</p>
    </section>
  );
}
