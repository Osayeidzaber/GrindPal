"use client";
import Link from "next/link";
import { Pal } from "@/components/gp/pal";
import { startTransition, useState } from "react";
import { useApi } from "@/lib/client";
import { ExamsSection } from "@/components/gp/exams";
import { WeekLoad } from "@/components/gp/week-load";
import { HomeworkCalendar } from "@/components/gp/calendar";
import { Dot, ErrorNote, PageHead, Rows, Segmented, Swap, useSlidingPill } from "@/components/gp/ui";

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
  const [view, setView] = useState<"day" | "month">("day");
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

  return (
    <>
      <PageHead title="Planner" sub={selDate.toLocaleDateString("en", { weekday: "long", day: "numeric", month: "long" })}>
        <Link href="/setup" className="gp-btn" style={{ minHeight: 40 }}>{all.some((s) => s.slots.length) ? "Rescan timetable" : "Scan timetable"}</Link>
      </PageHead>
      <ErrorNote>{subs.error || tasks.error}</ErrorNote>
      <WeekLoad onChanged={tasks.reload} />
      <ExamsSection subjects={all} />
      <Segmented label="View" value={view} onChange={setView} options={[{ value: "day", label: "Day" }, { value: "month", label: "Homework calendar" }]} />
      {view === "month" ? <HomeworkCalendar subjects={all} /> : <>

      <div ref={ref} role="tablist" aria-label="Day" className="gp-seg gp-days">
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
      </>}
    </>
  );
}
