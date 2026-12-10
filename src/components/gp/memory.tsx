"use client";
import { motion } from "motion/react";
import { useApi } from "@/lib/client";

type Card = { id: string; subject_id: string | null; box: number; due_on: string };
type Subjects = { subjects: { id: string; name: string; color: string }[] };

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const add = (s: string, n: number) => {
  const d = new Date(`${s}T12:00:00`);
  d.setDate(d.getDate() + n);
  return iso(d);
};
const wd = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString("en", { weekday: "short" });

/**
 * Memory forecast (no AI): reads the Leitner boxes your flashcards are in. Box 1 = just learned or forgotten,
 * box 5 = solid. Shows reviews due each day this week and which subject is fading, so you know where 5 minutes helps most.
 */
export function MemoryForecast({ onRescue }: { onRescue: () => void }) {
  const cards = useApi<{ cards: Card[] }>("/api/flashcards");
  const subs = useApi<Subjects>("/api/subjects");
  if (!cards.data || cards.data.cards.length === 0) return null;

  const today = iso(new Date());
  const all = cards.data.cards;
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = add(today, i);
    return { d, n: all.filter((c) => (i === 0 ? c.due_on <= d : c.due_on === d)).length };
  });
  const max = Math.max(1, ...week.map((w) => w.n));
  const overdue = all.filter((c) => c.due_on < today).length;

  const bySubject = (subs.data?.subjects ?? [])
    .map((s) => {
      const mine = all.filter((c) => c.subject_id === s.id);
      if (!mine.length) return null;
      // Strength: average box (1..5) → 0..100, minus a penalty for overdue cards (not reviewed in time = fading).
      const avg = mine.reduce((t, c) => t + c.box, 0) / mine.length;
      const late = mine.filter((c) => c.due_on < today).length / mine.length;
      return { ...s, count: mine.length, strength: Math.max(0, Math.round(((avg - 1) / 4) * 100 - late * 30)) };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => a.strength - b.strength);
  const fading = bySubject[0];
  const dueNow = week[0].n;

  return (
    <section className="gp-tile mf" aria-labelledby="mf-h">
      <div className="mf-top">
        <div>
          <h2 id="mf-h" className="gp-title">Memory forecast</h2>
          <p className="gp-dim mf-sub">
            {dueNow ? `${dueNow} card${dueNow > 1 ? "s" : ""} to review today${overdue ? `, ${overdue} overdue` : ""} · about ${Math.max(1, Math.round((dueNow * 12) / 60))} min` : "Nothing to review today. Your memory is up to date."}
            {fading && fading.strength < 50 ? ` · ${fading.name} is fading.` : ""}
          </p>
        </div>
        {dueNow > 0 && <button type="button" className="gp-btn gp-primary" onClick={onRescue}>5-minute rescue</button>}
      </div>

      <div className="mf-week" role="img" aria-label={week.map((w) => `${wd(w.d)} ${w.n} reviews`).join(", ")}>
        {week.map((w, i) => (
          <div key={w.d} className="mf-day">
            <span className="mf-n">{w.n || ""}</span>
            <div className="mf-track"><motion.i initial={{ height: 0 }} animate={{ height: `${(100 * w.n) / max}%` }} transition={{ type: "spring", stiffness: 300, damping: 30, delay: i * 0.03 }} data-today={i === 0 || undefined} /></div>
            <span className="mf-l">{i === 0 ? "Today" : wd(w.d)}</span>
          </div>
        ))}
      </div>

      {bySubject.length > 0 && (
        <ul className="mf-subs">
          {bySubject.slice(0, 5).map((s) => (
            <li key={s.id}>
              <span className="mf-name"><i style={{ background: s.color }} />{s.name}<small className="gp-dim">{s.count} cards</small></span>
              <span className="mf-bar"><motion.i initial={{ width: 0 }} animate={{ width: `${Math.max(4, s.strength)}%` }} transition={{ type: "spring", stiffness: 260, damping: 30 }} data-low={s.strength < 50 || undefined} /></span>
              <b>{s.strength}%</b>
            </li>
          ))}
        </ul>
      )}
      <p className="gp-note">Strength comes from how often you&apos;ve recalled each card correctly in a row. Cards you miss come back sooner.</p>
    </section>
  );
}
