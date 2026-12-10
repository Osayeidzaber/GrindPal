"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { api, fmtMin, useApi } from "@/lib/client";
import { ErrorNote, Rows, Segmented } from "@/components/gp/ui";
import type { GuardianView } from "@/lib/guardian-view";

const dayName = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
const shortDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const daysUntil = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);

type Linked = { students: { link_id: string; student_id: string }[] };

export default function StudentView() {
  const { id } = useParams<{ id: string }>();
  const [days, setDays] = useState<"14" | "30">("14");
  const { data: v, error, loading } = useApi<GuardianView>(`/api/family/${id}?days=${days}`);
  const { data: links } = useApi<Linked>("/api/family");
  const router = useRouter();
  const [err, setErr] = useState<string | null>(null);

  const unlink = async () => {
    const link = links?.students.find((s) => s.student_id === id);
    if (!link || !v || !confirm(`Unlink from ${v.student.nickname}? They'll need to give you a new code to link again.`)) return;
    try {
      await api(`/api/guardians/${link.link_id}`, { method: "DELETE" });
      router.push("/family");
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  if (loading) return <Rows n={4} h={110} />;
  if (!v) return (<><Link href="/family" className="fm-back">← All students</Link><ErrorNote>{error}</ErrorNote></>);

  const s = v.summary;
  const name = v.student.nickname;
  const maxMin = Math.max(30, ...v.daily.map((d) => d.studyMinutes));
  const top = Math.max(1, ...v.subjects.map((x) => x.studyMinutes));
  const graded = v.grades.filter((g) => g.currentPercent !== null);

  return (
    <>
      <Link href="/family" className="fm-back">← All students</Link>
      <section className="fm-head">
        <h1>{name}{v.student.grade ? <span className="gp-dim"> · Grade {v.student.grade}</span> : null}</h1>
        <p className="gp-dim">Focus time is timed by GrindPal&apos;s server from real study sessions. You&apos;re linked as their {v.viewer.role}.</p>
      </section>
      <ErrorNote>{err}</ErrorNote>

      <section className="fm-stats" aria-label="Last 7 days">
        <div className="gp-tile"><span className="gp-dim">Focus time, 7 days</span><b>{fmtMin(s.weekMinutes)}</b>
          <small className={s.weekMinutes >= s.prevWeekMinutes ? "fm-up" : "fm-warn"}>{s.weekMinutes >= s.prevWeekMinutes ? "▲" : "▼"} {fmtMin(Math.abs(s.weekMinutes - s.prevWeekMinutes))} vs week before</small></div>
        <div className="gp-tile"><span className="gp-dim">Homework done</span><b>{s.weekDone}</b><small className="gp-dim">{v.tasks.dueThisWeek} more due this week</small></div>
        <div className="gp-tile"><span className="gp-dim">Active days</span><b>{s.activeDays}/7</b><small className="gp-dim">studied or finished work</small></div>
        <div className="gp-tile"><span className="gp-dim">Overdue</span><b className={v.tasks.overdue ? "fm-warn" : undefined}>{v.tasks.overdue}</b><small className="gp-dim">{v.tasks.open} tasks open</small></div>
      </section>

      <section className="gp-tile">
        <div className="fm-row-head">
          <h2>Focus minutes per day</h2>
          <Segmented label="Range" value={days} onChange={setDays} options={[{ value: "14", label: "14 days" }, { value: "30", label: "30 days" }]} />
        </div>
        <div className="fm-bars" style={{ gridTemplateColumns: `repeat(${v.daily.length}, 1fr)` }} role="img"
          aria-label={`Daily focus minutes: ${v.daily.map((d) => `${shortDate(d.date)} ${d.studyMinutes}`).join(", ")}`}>
          {v.daily.map((d) => (
            <div key={d.date} className="fm-bar" title={`${shortDate(d.date)}: ${d.studyMinutes} min, ${d.tasksDone} done`}>
              <i style={{ height: `${Math.max(2, (100 * d.studyMinutes) / maxMin)}%` }} data-today={d.date === v.today ? "" : undefined} />
              {v.daily.length <= 14 && <span>{dayName(d.date).slice(0, 2)}</span>}
            </div>
          ))}
        </div>
      </section>

      <div className="fm-two">
        <section className="gp-tile">
          <h2>Grades and predictions</h2>
          {graded.length === 0 ? <p className="gp-dim">No marks added yet.</p> : (
            <ul className="fm-list">
              {graded.map((g) => (
                <li key={g.subjectId}>
                  <span className="fm-dot" style={{ background: g.color }} />
                  <span className="fm-grow"><b>{g.name}</b><small className="gp-dim">{g.marks} mark{g.marks === 1 ? "" : "s"}{g.targetPercent ? ` · target ${g.targetPercent}%` : ""}</small></span>
                  <span className="fm-grade"><b>{g.currentGrade}</b><small className="gp-dim">{g.currentPercent}% now</small></span>
                  <span className="fm-grade"><b className="gp-dim">{g.predictedGrade ?? "–"}</b><small className="gp-dim">{g.predictedPercent === null ? "needs 2 marks" : `${g.predictedPercent}% next ${g.trend === "up" ? "↗" : "↘"}`}</small></span>
                </li>
              ))}
            </ul>
          )}
          <p className="gp-note fm-note">Prediction is a straight-line trend through the marks so far: a guide, not a forecast.</p>
        </section>

        <section className="gp-tile">
          <h2>Coming up</h2>
          {v.exams.length === 0 ? <p className="gp-dim">No tests in the next 45 days.</p> : (
            <ul className="fm-list">
              {v.exams.map((e, i) => (
                <li key={i}>
                  <span className="fm-dot" style={{ background: e.color ?? "var(--lav)" }} />
                  <span className="fm-grow"><b>{e.title}</b><small className="gp-dim">{e.subject ?? "No subject"} · {shortDate(e.date)}</small></span>
                  <span className="fm-pill">{daysUntil(v.today, e.date) === 0 ? "Today" : `${daysUntil(v.today, e.date)} days`}</span>
                </li>
              ))}
            </ul>
          )}
          <h2 className="fm-sub">Practice quizzes</h2>
          <p className="gp-dim">{s.quizAverage === null ? "No quizzes in the last 60 days." : `Average ${s.quizAverage}% over the last ${s.quizCount} quiz${s.quizCount === 1 ? "" : "zes"}${s.hardModeUsed ? ", including hard mode" : ""}.`}</p>
        </section>
      </div>

      <div className="fm-two">
        <section className="gp-tile">
          <h2>Time per subject</h2>
          {v.subjects.length === 0 ? <p className="gp-dim">No subjects yet.</p> : (
            <ul className="fm-list">
              {v.subjects.map((x) => (
                <li key={x.id} className="fm-col">
                  <span className="fm-split"><b>{x.name}</b><span className="gp-dim">{fmtMin(x.studyMinutes)}</span></span>
                  <span className="fm-track"><i style={{ width: `${(100 * x.studyMinutes) / top}%`, background: x.color }} /></span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="gp-tile">
          <h2>Recent focus sessions</h2>
          {v.focusSessions.length === 0 ? <p className="gp-dim">No focus sessions in this period.</p> : (
            <ul className="fm-list">
              {v.focusSessions.map((f, i) => (
                <li key={i}>
                  <span className="fm-dot" style={{ background: f.color ?? "var(--mint)" }} />
                  <span className="fm-grow"><b>{f.subject ?? "General study"}</b><small className="gp-dim">{new Date(f.startedAt).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</small></span>
                  <span className="fm-pill">{fmtMin(f.minutes)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <p className="gp-note fm-foot">You see totals, grades, focus time and test dates only. {name}&apos;s notes, homework details, friends and chats stay private.</p>
      <button type="button" className="gp-btn fm-unlink" onClick={unlink}>Unlink {name}</button>
    </>
  );
}
