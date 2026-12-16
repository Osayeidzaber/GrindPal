"use client";
import { useConfirm } from "@/components/gp/confirm";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { api, fmtMin, useApi } from "@/lib/client";
import { ErrorNote, Segmented, Skeleton } from "@/components/gp/ui";
import { Crumbs } from "@/components/gp/crumbs";
import type { GuardianView } from "@/lib/guardian-view";

const dayName = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
const shortDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const daysUntil = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);

type Linked = { students: { link_id: string; student_id: string }[] };

/**
 * What a linked parent/teacher sees for one student. `preview`: a student's "View as parent" on their own data
 * (/parent-view): same screen, read-only, no unlink.
 */
export function StudentView({ preview = false }: { preview?: boolean }) {
  const [confirm, confirmUi] = useConfirm();
  const { id } = useParams<{ id: string }>();
  const [days, setDays] = useState<"14" | "30">("14");
  const { data: v, error, loading } = useApi<GuardianView>(preview ? `/api/me/parent-preview?days=${days}` : `/api/family/${id}?days=${days}`, "GET", { keep: true });
  const { data: links } = useApi<Linked>(preview ? null : "/api/family");
  const router = useRouter();
  const [err, setErr] = useState<string | null>(null);

  const unlink = async () => {
    const link = links?.students.find((s) => s.student_id === id);
    if (!link || !v || !(await confirm({ title: `Unlink from ${v.student.nickname}?`, detail: "You'll stop seeing their progress. They'll need to give you a new code to link again.", action: "Unlink" }))) return;
    try {
      await api(`/api/guardians/${link.link_id}`, { method: "DELETE" });
      router.push("/family");
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  if (loading)
    return (
      <div className="st" style={{ gap: 16 }} aria-busy="true" aria-label="Loading">
        <Skeleton h={20} w={240} />
        <Skeleton h={64} w={320} />
        <div className="g">{[0, 1, 2, 3].map((i) => <div key={i} className="c3"><Skeleton h={120} /></div>)}</div>
        <Skeleton h={240} />
      </div>
    );
  if (!v) return (<>{!preview && <Link href="/family" className="fm-back">← All students</Link>}<ErrorNote>{error}</ErrorNote></>);

  const s = v.summary;
  const name = v.student.nickname;
  const periodMinutes = v.daily.reduce((sum, d) => sum + d.studyMinutes, 0);
  const periodDone = v.daily.reduce((sum, d) => sum + d.tasksDone, 0);
  const periodActive = v.daily.filter((d) => d.studyMinutes > 0 || d.tasksDone > 0).length;
  const maxMin = Math.max(30, ...v.daily.map((d) => d.studyMinutes));
  const top = Math.max(1, ...v.subjects.map((x) => x.studyMinutes));
  const graded = v.grades.filter((g) => g.currentPercent !== null);

  return (
    <>
      {preview ? (
        <div className="t fx sp" role="note" style={{ flexDirection: "row", gap: 12, flexWrap: "wrap", background: "var(--raised)" }}>
          <span className="st" style={{ gap: 2 }}><b>This is what a parent sees</b><span className="sm dm">Totals only: no diary photos, notes, chats or quiz answers. A parent links with a code from your Settings.</span></span>
          <Link href="/dashboard" className="btn">Back to my view</Link>
        </div>
      ) : (
        <Crumbs items={[{ href: "/family", label: "All students" }, { label: name }]} />
      )}
      <div className="head">
        <div className="fx" style={{ gap: 12 }}>
          <i className="av" style={{ width: 48, height: 48, border: 0 }}><i style={{ background: "var(--lav)", width: 48, height: 48, fontSize: 16, border: 0 }}>{name.slice(0, 2).toUpperCase()}</i></i>
          <div className="st" style={{ gap: 4 }}>
            <h1 className="ta"><span>{name}</span></h1>
            <span className="dm">{v.student.grade ? `Grade ${v.student.grade} · ` : ""}{preview ? "parent preview" : `linked as their ${v.viewer.role}`} · totals only</span>
          </div>
        </div>
        <Segmented label="Range" value={days} onChange={setDays} options={[{ value: "14", label: "14 days" }, { value: "30", label: "30 days" }]} />
      </div>
      <ErrorNote>{err}</ErrorNote>

      <section className="g a" aria-label={`Last ${days} days`}>
        <div className="c3 t solid" style={{ background: "var(--lav)" }}><span className="sm dm">Focus time, {days} days</span><b className="big roll" style={{ fontSize: 30 }}>{fmtMin(periodMinutes)}</b>
          <small className={s.weekMinutes >= s.prevWeekMinutes ? "fm-up" : "fm-warn"}>{s.weekMinutes >= s.prevWeekMinutes ? "▲" : "▼"} {fmtMin(Math.abs(s.weekMinutes - s.prevWeekMinutes))} this week vs last</small></div>
        <div className="c3 t solid" style={{ background: "var(--orange)" }}><span className="sm dm">Homework done, {days} days</span><b className="big roll" style={{ fontSize: 30 }}>{periodDone}</b><small className="dm">{v.tasks.dueThisWeek} more due this week</small></div>
        <div className="c3 t" style={{ background: "var(--raised)" }}><span className="sm dm">Active days</span><b className="big roll" style={{ fontSize: 30 }}>{periodActive}/{v.daily.length}</b><small className="dm">studied or finished work</small></div>
        <div className="c3 t"><span className="sm dm">Overdue</span><b className="big roll" style={{ fontSize: 30 }}>{v.tasks.overdue}</b><small className="dm">{v.tasks.open} {v.tasks.open === 1 ? "task" : "tasks"} open</small></div>
      </section>

      <section className="t a">
        <div className="fx sp"><h2>This week in short</h2><span className="sm dm">made by rules from their data, no AI</span></div>
        <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.6 }}>{v.report.map((line) => <li key={line}>{line}</li>)}</ul>
      </section>

      <section className="t a">
        <div className="fx sp"><h2>Focus minutes per day</h2><span className="sm dm">last {days} days</span></div>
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

      <div className="g a">
        <section className="c7 t">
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

        <section className="c5 t">
          <h2>Coming up</h2>
          {v.exams.length === 0 ? <p className="gp-dim">No tests in the next 45 days.</p> : (
            <ul className="fm-list">
              {v.exams.map((e, i) => (
                <li key={i}>
                  <span className="fm-dot" style={{ background: e.color ?? "var(--lav)" }} />
                  <span className="fm-grow"><b>{e.title}</b><small className="gp-dim">{e.subject ?? "No subject"} · {shortDate(e.date)}</small></span>
                  <span className="fm-pill">{daysUntil(v.today, e.date) === 0 ? "Today" : `${daysUntil(v.today, e.date)} ${daysUntil(v.today, e.date) === 1 ? "day" : "days"}`}</span>
                </li>
              ))}
            </ul>
          )}
          <h2 className="fm-sub">Practice quizzes</h2>
          <p className="gp-dim">{s.quizAverage === null ? "No quizzes in the last 60 days." : `Average ${s.quizAverage}% over the last ${s.quizCount} quiz${s.quizCount === 1 ? "" : "zes"}${s.hardModeUsed ? ", including hard mode" : ""}.`}</p>
        </section>
      </div>

      <div className="g a">
        <section className="c7 t">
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
        <section className="c5 t">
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
      {!preview && <button type="button" className="gp-btn fm-unlink" onClick={unlink}>Unlink {name}</button>}
      {confirmUi}
    </>
  );
}
