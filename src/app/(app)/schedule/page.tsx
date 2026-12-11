"use client";
import Link from "next/link";
import { Pal } from "@/components/gp/pal";
import { Fragment, startTransition, useState } from "react";
import { useApi } from "@/lib/client";
import { ExamsSection } from "@/components/gp/exams";
import { WeekLoad } from "@/components/gp/week-load";
import { HomeworkCalendar } from "@/components/gp/calendar";
import { Dot, ErrorNote, PageHead, Rows, Swap, useSlidingPill } from "@/components/gp/ui";

type Slot = { id: string; day_of_week: number; start_time: string; end_time: string | null; room: string | null };
type Subjects = { subjects: { id: string; name: string; color: string; slots: Slot[] }[] };
type Tasks = { tasks: { id: string; title: string; due_date: string | null; subject_id: string | null }[] };
type Exams = { exams: { id: string; title: string; exam_date: string; subject_id: string | null }[] };

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const hm = (t: string | null) => (t ? t.slice(0, 5) : "");

/** One day at a time (a 7-period routine doesn't fit a week grid on a phone). Week starts Sunday, like school. */
export default function Schedule() {
  const subs = useApi<Subjects>("/api/subjects");
  const tasks = useApi<Tasks>("/api/tasks?status=open");
  const exams = useApi<Exams>("/api/exams");
  const [pick, setPick] = useState<string | null>(null);
  const { ref, pill } = useSlidingPill('[aria-selected="true"]', [pick, !!subs.data]);

  // Dates only after data loads: they must come from the browser, not the prerender.
  if (!subs.data)
    return (
      <>
        <PageHead title="Planner" />
        <ErrorNote>{subs.error}</ErrorNote>
        {!subs.error && <Rows n={5} h={58} />}
      </>
    );

  const now = new Date();
  const sunday = new Date(now);
  sunday.setDate(now.getDate() - now.getDay());
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(sunday);
    d.setDate(sunday.getDate() + i);
    return d;
  });
  const today = iso(now);
  const sel = pick ?? today;
  const selDate = days.find((d) => iso(d) === sel) ?? now;
  const all = subs.data.subjects;
  const color = (id: string | null) => all.find((s) => s.id === id)?.color ?? "var(--dim)";
  const slots = all
    .flatMap((s) => s.slots.filter((x) => x.day_of_week === selDate.getDay()).map((x) => ({ ...x, s })))
    .sort((a, b) => a.start_time.localeCompare(b.start_time));
  const due = (tasks.data?.tasks ?? []).filter((t) => t.due_date === sel);
  const ex = (exams.data?.exams ?? []).filter((e) => e.exam_date === sel);
  const busy = (d: Date) => all.some((s) => s.slots.some((x) => x.day_of_week === d.getDay())) || (tasks.data?.tasks ?? []).some((t) => t.due_date === iso(d));

  // Week grid: one column per school day, one row per period.
  const school = days.filter((d) => all.some((s) => s.slots.some((x) => x.day_of_week === d.getDay())));
  const perDay = (d: Date) => all.flatMap((s) => s.slots.filter((x) => x.day_of_week === d.getDay()).map((x) => ({ ...x, s }))).sort((p, q) => p.start_time.localeCompare(q.start_time));
  const periods = Math.max(0, ...school.map((d) => perDay(d).length));

  return (
    <div className="st" style={{ gap: 14 }}>
      <div className="head">
        <div className="st" style={{ gap: 4 }}>
          <h1 className="ta"><span>Planner</span></h1>
          <span className="dm">{days[0].toLocaleDateString("en", { day: "numeric", month: "long" })} – {days[6].toLocaleDateString("en", { day: "numeric", month: "long" })}</span>
        </div>
        <Link href="/setup" className="btn">{all.some((s) => s.slots.length) ? "Rescan timetable" : "Scan timetable"}</Link>
      </div>
      <ErrorNote>{subs.error || tasks.error}</ErrorNote>
      <div className="g a">
        <section className="c8 t" style={{ padding: 14 }} aria-label="This week's timetable">
          {school.length ? (
            <div className="pl-week" style={{ gridTemplateColumns: `40px repeat(${school.length}, minmax(0, 1fr))` }}>
              <span />
              {school.map((d) => (
                <button key={iso(d)} type="button" className="pl-dayhead" data-today={iso(d) === today || undefined} aria-pressed={iso(d) === sel} onClick={() => startTransition(() => setPick(iso(d)))}>
                  {d.toLocaleDateString("en", { weekday: "short", day: "numeric" })}{iso(d) === today ? " · today" : ""}
                </button>
              ))}
              {Array.from({ length: periods }, (_, p) => (
                <Fragment key={p}>
                  <span className="sm dm" style={{ alignSelf: "center" }}>P{p + 1}</span>
                  {school.map((d) => {
                    const x = perDay(d)[p];
                    if (!x) return <span key={iso(d)} />;
                    const dueHere = (tasks.data?.tasks ?? []).some((t) => t.due_date === iso(d) && t.subject_id === x.s.id);
                    return (
                      <button key={iso(d)} type="button" className="row pl-cell" style={{ borderLeft: `3px solid ${x.s.color}`, outline: iso(d) === sel ? "1px solid var(--mint)" : undefined }} onClick={() => startTransition(() => setPick(iso(d)))}>
                        <b>{x.s.name}</b>
                        <span className="sm" style={{ color: dueHere ? "var(--orange)" : "var(--dim)" }}>{dueHere ? "homework due" : x.room ?? hm(x.start_time)}</span>
                      </button>
                    );
                  })}
                </Fragment>
              ))}
            </div>
          ) : (
            <div className="st" style={{ alignItems: "center", textAlign: "center", padding: 30, gap: 10 }}>
              <Pal state="thinking" size={88} />
              <b style={{ fontSize: 18 }}>No timetable yet</b>
              <p className="dm">Snap your school routine and Pal fills in every day for you.</p>
              <Link href="/setup" className="btn pri">Scan your timetable</Link>
            </div>
          )}
        </section>
        <aside className="c4 st" style={{ gap: 12 }}>
          <section className="t">
            <div className="fx sp"><h2>Homework calendar</h2><span className="sm dm">tap a day</span></div>
            <HomeworkCalendar subjects={all} />
          </section>
        </aside>
      </div>
      <div className="g a">
        <section className="c6 t">
          <div className="fx sp"><h2>{selDate.toLocaleDateString("en", { weekday: "long", day: "numeric", month: "short" })}</h2><span className="tag">{slots.length} classes · {due.length + ex.length} due</span></div>
      <div ref={ref} role="tablist" aria-label="Day" className="gp-seg gp-days pl-phone-days">
        {pill}
        {days.map((d) => {
          const key = iso(d);
          return (
            <button key={key} type="button" role="tab" aria-selected={key === sel} aria-current={key === today ? "date" : undefined} onClick={() => startTransition(() => setPick(key))}>
              <span className="gp-days-wd">{d.toLocaleDateString("en", { weekday: "short" })}</span>
              <span className="gp-days-n">{d.getDate()}</span>
              <span aria-hidden className="gp-days-dot" data-on={busy(d) || undefined} />
            </button>
          );
        })}
      </div>

      <Swap k={sel}>
        <div className="gp-stack" style={{ gap: 16 }}>
          {(ex.length > 0 || due.length > 0) && (
            <div className="gp-list" aria-label="Due this day">
              {ex.map((e) => (
                <Link key={e.id} href={`/exam/${e.id}`} className="gp-li">
                  <Dot color="var(--pink)" />
                  <span style={{ flex: 1, fontWeight: 600 }}>{e.title}</span>
                  <span className="gp-sub" style={{ color: "var(--pink)" }}>Exam</span>
                </Link>
              ))}
              {due.map((t) => (
                <div key={t.id}>
                  <Dot color={color(t.subject_id)} />
                  <span style={{ flex: 1 }}>{t.title}</span>
                  <span className="gp-sub">Due</span>
                </div>
              ))}
            </div>
          )}

          {slots.length ? (
            <div className="gp-list" aria-label="Classes">
              {slots.map((x, i) => (
                <div key={x.id}>
                  <span className="gp-sub" style={{ width: 44, flex: "none", fontWeight: 600 }}>{hm(x.start_time)}</span>
                  <span style={{ width: 3, alignSelf: "stretch", borderRadius: 3, background: x.s.color, flex: "none" }} />
                  <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
                    <span style={{ fontWeight: 600 }}>{x.s.name}</span>
                    <span className="gp-sub">
                      Period {i + 1}
                      {x.end_time ? ` · until ${hm(x.end_time)}` : ""}
                      {x.room ? ` · ${x.room}` : ""}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="gp-tile gp-empty">
              <Pal state={all.length ? "sleepy" : "thinking"} size={88} />
              <p style={{ fontWeight: 650, fontSize: 18 }}>{all.length ? "No classes this day" : "No timetable yet"}</p>
              <p className="gp-dim">{all.length ? "A free day. Get ahead on homework or take a breather." : "Snap your school routine and Pal fills in every day for you."}</p>
              {!all.length && <Link href="/setup" className="gp-btn gp-primary">Scan your timetable</Link>}
            </div>
          )}
        </div>
      </Swap>
        </section>
        <section className="c6 t">
          <WeekLoad onChanged={tasks.reload} />
        </section>
      </div>
      <section id="exams" className="t a" style={{ scrollMarginTop: 90 }}>
        <ExamsSection subjects={all} />
      </section>
    </div>
  );
}
