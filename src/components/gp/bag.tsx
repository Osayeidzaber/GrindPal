"use client";
import Link from "next/link";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { useApi } from "@/lib/client";

type Lesson = { id: string; name: string; color: string; at: string };
type Task = { id: string; title: string; status: string; subject_id: string | null; type: string };

// Things a subject usually needs besides its book. Plain rules, easy to extend.
const EXTRAS: [RegExp, string][] = [
  [/\b(p\.?e\.?|physical|sport|games)\b/i, "PE kit"],
  [/math|physics|chem|account|statistic/i, "Calculator"],
  [/\bart\b|design|drawing/i, "Art things"],
  [/music/i, "Instrument / music book"],
  [/computer|\bict\b|\bcs\b/i, "Charged laptop / USB"],
];

/**
 * Pack my bag: tomorrow's lessons in order, what to hand in for each (unfinished work flagged),
 * and the kit those lessons need. Ticks are remembered on this device for that date only. No AI.
 */
export function PackBag({ day, label, lessons }: { day: string; label: string; lessons: Lesson[] }) {
  const tasks = useApi<{ tasks: Task[] }>(`/api/tasks?from=${day}&to=${day}`);
  const key = `gp-bag:${day}`;
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      // Restore from storage after mount (not during render: storage can be blocked or empty).
      const id = requestAnimationFrame(() => setTicked(new Set(raw ? (JSON.parse(raw) as string[]) : [])));
      return () => cancelAnimationFrame(id);
    } catch {
      return;
    }
  }, [key]);
  const toggle = (id: string) =>
    setTicked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      try { localStorage.setItem(key, JSON.stringify([...n])); } catch { /* private mode: still works this visit */ }
      return n;
    });

  const seen = new Set<string>();
  const unique = lessons.filter((l) => (seen.has(l.id) ? false : (seen.add(l.id), true)));
  const extras = [...new Set(unique.flatMap((l) => EXTRAS.filter(([re]) => re.test(l.name)).map(([, item]) => item)))];
  const due = tasks.data?.tasks ?? [];
  const unfinished = due.filter((t) => t.status !== "done");
  const items = [
    ...unique.map((l) => `book:${l.id}`),
    ...due.map((t) => `hw:${t.id}`),
    ...extras.map((e) => `x:${e}`),
  ];
  const done = items.filter((i) => ticked.has(i)).length;
  const all = items.length > 0 && done === items.length;

  return (
    <section className="bag" aria-labelledby="bag-h">
      <div className="gp-sec">
        <h2 id="bag-h">Pack for {label}</h2>
        <span className="gp-sub">{all ? "All packed" : `${done}/${items.length}`}</span>
      </div>
      <div className="bag-bar" aria-hidden><motion.i animate={{ width: `${items.length ? (100 * done) / items.length : 0}%` }} transition={{ type: "spring", stiffness: 300, damping: 30 }} data-all={all || undefined} /></div>
      {unfinished.length > 0 && (
        <Link href="/tonight" className="bag-warn">
          <b>{unfinished.length} thing{unfinished.length > 1 ? "s" : ""} to hand in aren&apos;t done yet</b>
          <span>Do {unfinished.length > 1 ? "them" : "it"} tonight →</span>
        </Link>
      )}
      <ul className="bag-list">
        {unique.map((l) => {
          const hw = due.filter((t) => t.subject_id === l.id);
          return (
            <li key={l.id}>
              <Row id={`book:${l.id}`} on={ticked.has(`book:${l.id}`)} toggle={toggle}>
                <i style={{ background: l.color }} /><span><b>{l.name}</b> book &amp; notes</span><small>{l.at}</small>
              </Row>
              {hw.map((t) => (
                <Row key={t.id} id={`hw:${t.id}`} on={ticked.has(`hw:${t.id}`)} toggle={toggle} sub>
                  <span>Hand in: {t.title}</span>
                  {t.status !== "done" && <em>not done</em>}
                </Row>
              ))}
            </li>
          );
        })}
        {due.filter((t) => !unique.some((l) => l.id === t.subject_id)).map((t) => (
          <li key={t.id}><Row id={`hw:${t.id}`} on={ticked.has(`hw:${t.id}`)} toggle={toggle}><span>Hand in: {t.title}</span>{t.status !== "done" && <em>not done</em>}</Row></li>
        ))}
        {extras.map((e) => (
          <li key={e}><Row id={`x:${e}`} on={ticked.has(`x:${e}`)} toggle={toggle}><span>{e}</span></Row></li>
        ))}
      </ul>
    </section>
  );
}

function Row({ id, on, toggle, sub, children }: { id: string; on: boolean; toggle: (id: string) => void; sub?: boolean; children: React.ReactNode }) {
  return (
    <label className="bag-row" data-sub={sub || undefined} data-on={on || undefined}>
      <input type="checkbox" className="gp-check" checked={on} onChange={() => toggle(id)} />
      {children}
    </label>
  );
}
