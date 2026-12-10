"use client";
import Link from "next/link";
import { useApi } from "@/lib/client";
import { Dot, ErrorNote, PageHead, Rows } from "@/components/gp/ui";

type Slot = { id: string; day_of_week: number; start_time: string; end_time: string | null; room: string | null };
type Subjects = { subjects: { id: string; name: string; color: string; slots: Slot[] }[] };
type Tasks = { tasks: { id: string; title: string; due_date: string | null; subject_id: string | null }[] };
type Exams = { exams: { id: string; title: string; exam_date: string; subject_id: string | null }[] };

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default function Schedule() {
  const subs = useApi<Subjects>("/api/subjects");
  const tasks = useApi<Tasks>("/api/tasks?status=open");
  const exams = useApi<Exams>("/api/exams");

  // This week, Monday first (day_of_week: 0 = Sunday). Only after data loads: the date must come from the browser.
  if (!subs.data) return <><PageHead title="This week" /><ErrorNote>{subs.error}</ErrorNote>{!subs.error && <Rows n={4} h={80} />}</>;
  const now = new Date();
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });
  const color = (id: string | null) => subs.data?.subjects.find((s) => s.id === id)?.color ?? "var(--dim)";
  const today = iso(now);

  return (
    <>
      <PageHead title="This week" sub="Classes from your timetable, with homework and exams on the day they're due.">
        <Link href="/setup" className="gp-btn">Rescan timetable</Link>
      </PageHead>
      <ErrorNote>{subs.error || tasks.error}</ErrorNote>
      {subs.loading ? (
        <Rows n={4} h={80} />
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(140px, 1fr))", gap: 12, overflowX: "auto", paddingBottom: 6 }}>
          {days.map((d) => {
            const key = iso(d);
            const dow = d.getDay();
            const isToday = key === today;
            const slots = (subs.data?.subjects ?? []).flatMap((s) => s.slots.filter((x) => x.day_of_week === dow).map((x) => ({ ...x, s }))).sort((a, b) => a.start_time.localeCompare(b.start_time));
            const due = (tasks.data?.tasks ?? []).filter((t) => t.due_date === key);
            const ex = (exams.data?.exams ?? []).filter((e) => e.exam_date === key);
            return (
              <section key={key} className="gp-stack" style={{ gap: 8, minWidth: 0 }} aria-label={d.toDateString()}>
                <div style={{ padding: "10px 12px", borderRadius: 18, background: isToday ? "#fff" : "var(--surface)", color: isToday ? "var(--ink)" : "var(--text)", display: "flex", alignItems: "baseline", gap: 8 }}>
                  <b>{d.toLocaleDateString("en", { weekday: "short" })}</b>
                  <span style={{ fontSize: 24, fontWeight: 650 }}>{d.getDate()}</span>
                </div>
                {ex.map((e) => (
                  <div key={e.id} style={{ padding: 12, borderRadius: 16, background: "var(--pink)", color: "var(--ink)" }}>
                    <b>{e.title}</b>
                    <div style={{ fontSize: 12, fontWeight: 600 }}>Exam</div>
                  </div>
                ))}
                {slots.map((x) => (
                  <div key={x.id} style={{ padding: 12, borderRadius: 16, background: "var(--surface)", borderLeft: `4px solid ${x.s.color}` }}>
                    <span className="gp-dim" style={{ fontSize: 12, fontWeight: 600 }}>
                      {x.start_time.slice(0, 5)}
                      {x.room ? ` · ${x.room}` : ""}
                    </span>
                    <div style={{ fontWeight: 600 }}>{x.s.name}</div>
                  </div>
                ))}
                {due.map((t) => (
                  <div key={t.id} style={{ padding: "10px 12px", borderRadius: 16, border: "1px dashed var(--line)", display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}>
                    <Dot color={color(t.subject_id)} />
                    <span>Due: {t.title}</span>
                  </div>
                ))}
                {!slots.length && !due.length && !ex.length && <span className="gp-dim" style={{ fontSize: 13, padding: "4px 12px" }}>Free</span>}
              </section>
            );
          })}
        </div>
      )}
      {subs.data && subs.data.subjects.length === 0 && (
        <p className="gp-dim">
          No timetable yet. <Link href="/setup">Scan your timetable</Link> to fill this in.
        </p>
      )}
    </>
  );
}
