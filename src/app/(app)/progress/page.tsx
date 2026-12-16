"use client";
import { useConfirm } from "@/components/gp/confirm";
import type { ReactNode } from "react";
import { useState } from "react";
import { api, fmtMin, useApi } from "@/lib/client";
import { CountUp } from "@/components/gp/motion";
import { Popover, usePopover } from "@/components/cult/popover";
import { Dot, ErrorNote, Rows, Skeleton } from "@/components/gp/ui";
import { Select } from "@/components/gp/select";
import { WhatIf } from "@/components/gp/what-if";
import { WeekReview } from "@/components/gp/review";
import Link from "next/link";
import { WhyThis } from "@/components/gp/why-this";

type Grade = {
  subject: { id: string; name: string; color: string };
  assessments: { id: string; name: string; percent: number; weight: number; taken_on: string | null }[];
  currentPercent: number | null;
  currentGrade: string | null;
  predictedPercent: number | null;
  predictedGrade: string | null;
  trend: "up" | "down" | "not_enough_data";
  targetPercent: number | null;
  neededOnNext: { percent: number | null; note: string | null } | null;
  method: string;
};
type Progress = {
  daily: { date: string; studyMinutes: number; tasksDone: number }[];
  bySubject: { subject: { id: string; name: string; color: string }; studyMinutes: number; tasksDone: number }[];
  quizScores: { date: string; percent: number; subjectId: string | null }[];
  totals: { studyMinutesThisWeek: number; tasksDoneThisWeek: number; openTasks: number; overdueTasks: number; streakDays: number };
};

export default function ProgressPage() {
  return (
    <div className="st" style={{ gap: 16 }}>
      <div className="head">
        <div className="st" style={{ gap: 4 }}>
          <h1 className="ta"><span>Progress</span></h1>
          <span className="dm">Your study time, marks and predicted grades.</span>
        </div>
        <WeekReview />
      </div>
      <Habits />
      {/* Paper marks and your own marks read as one card: both feed the predicted grade. */}
      <div className="st" style={{ gap: 16 }}>
        <StudySpace />
        <section className="t">
          <h2>Marks and predicted grades</h2>
          <Grades />
        </section>
      </div>
    </div>
  );
}

function Grades() {
  const [confirm, confirmUi] = useConfirm();
  const { data, error, loading, reload } = useApi<{ subjects: Grade[] }>("/api/grades");
  const [f, setF] = useState({ subject_id: "", name: "", score: "", max_score: "100" });
  const [err, setErr] = useState<string | null>(null);

  const add = async () => {
    setErr(null);
    try {
      await api("/api/grades", { body: { subject_id: f.subject_id, name: f.name, score: Number(f.score), max_score: Number(f.max_score) } });
      setF({ ...f, name: "", score: "" });
      reload();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const removeMark = async (id: string, name: string) => {
    if (!(await confirm({ title: `Delete the mark "${name}"?`, detail: "It comes out of your averages and predicted grade. This can't be undone.", action: "Delete mark" }))) return;
    setErr(null);
    try {
      await api(`/api/grades/${id}`, { method: "DELETE" });
      reload();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  if (loading) return <Rows n={3} h={160} />;
  const subjects = data?.subjects ?? [];
  return (
    <div className="gp-stack" style={{ gap: 16 }}>
      <ErrorNote>{error || err}</ErrorNote>
      <details className="gp-details gp-list" open={subjects.every((s) => s.currentPercent === null) || undefined}>
      <summary style={{ fontWeight: 600 }}>Add a mark</summary>
      <form style={{ display: "flex", gap: 12, alignItems: "flex-end", flexWrap: "wrap", padding: "4px 16px 16px" }} onSubmit={(e) => (e.preventDefault(), add())}>
        <div className="gp-label" style={{ minWidth: 200 }}>
          Subject
          <Select label="Subject" placeholder="Choose…" value={f.subject_id} onChange={(subject_id) => setF({ ...f, subject_id })} options={subjects.map((s) => ({ value: s.subject.id, label: s.subject.name }))} />
        </div>
        <label className="gp-label" style={{ flex: "1 1 200px" }}>
          Test or assignment
          <input className="gp-input" required maxLength={120} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Chapter 3 test" />
        </label>
        <label className="gp-label">
          Score
          <input className="gp-input" required type="number" min={0} step="any" value={f.score} onChange={(e) => setF({ ...f, score: e.target.value })} style={{ width: 90 }} />
        </label>
        <label className="gp-label">
          Out of
          <input className="gp-input" required type="number" min={1} step="any" value={f.max_score} onChange={(e) => setF({ ...f, max_score: e.target.value })} style={{ width: 90 }} />
        </label>
        <button className="gp-btn gp-primary">Add mark</button>
      </form>
      </details>

      {subjects.length === 0 ? (
        <p className="gp-dim">Add subjects in setup first.</p>
      ) : (
        <>
        <div className="gp-grid">
          {subjects.filter((s) => s.currentPercent !== null).map((s) => (
            <article key={s.subject.id} className="gp-tile gp-stack" style={{ gridColumn: "span 6", gap: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <Dot color={s.subject.color} />
                <h2 className="gp-title" style={{ flex: 1 }}>{s.subject.name}</h2>
                {s.trend !== "not_enough_data" && <span className="gp-sub" style={{ color: s.trend === "up" ? "var(--mint)" : "var(--orange)" }}>{s.trend === "up" ? "↑ up" : "↓ down"}</span>}
              </div>
              {s.currentPercent === null ? (
                <p className="gp-dim">No marks yet. Add your first test above.</p>
              ) : (
                <>
                  <div style={{ display: "flex", gap: 28, flexWrap: "wrap", alignItems: "flex-end" }}>
                    <div>
                      <div className="gp-big" style={{ fontSize: 52 }}>{s.currentGrade}</div>
                      <div className="gp-dim" style={{ fontSize: 13 }}>from test marks · {s.currentPercent}%</div>
                    </div>
                    <div>
                      <div className="gp-big" style={{ fontSize: 52, color: "var(--dim)" }}>{s.predictedGrade ?? "–"}</div>
                      <div className="gp-dim" style={{ fontSize: 13 }}>predicted{s.predictedPercent !== null ? ` · ${s.predictedPercent}%` : ""}</div>
                    </div>
                    {s.neededOnNext && (
                      <div style={{ flex: "1 1 160px" }}>
                        <div style={{ fontWeight: 600 }}>{s.neededOnNext.percent !== null ? `Need ${s.neededOnNext.percent}% next time` : s.neededOnNext.note}</div>
                        <div className="gp-dim" style={{ fontSize: 13 }}>to reach your {s.targetPercent}% target</div>
                      </div>
                    )}
                  </div>
                  <Spark points={s.assessments.map((a) => a.percent)} color={s.subject.color} label={`${s.subject.name} marks`} />
                  <WhatIf marks={s.assessments.map((a) => ({ percent: Number(a.percent), weight: Number(a.weight) }))} target={s.targetPercent} color={s.subject.color} />
                  <span className="gp-note">{s.method}</span>
                  <details className="gp-details">
                    <summary className="gp-dim">Marks ({s.assessments.length})</summary>
                    <div className="gp-list" style={{ marginTop: 12, overflow: "visible" }}>
                      {s.assessments.map((a) => (
                        <div key={a.id}>
                          <span style={{ flex: 1, minWidth: 0 }}>{a.name}<span className="gp-sub" style={{ display: "block" }}>{Math.round(a.percent)}%{a.taken_on ? ` · ${a.taken_on}` : ""}</span></span>
                          <Popover label="Edit" sheet="Edit mark"><MarkEdit mark={a} onSaved={reload} /></Popover>
                          <button type="button" className="gp-btn" aria-label={`Delete ${a.name}`} onClick={() => removeMark(a.id, a.name)}>Delete</button>
                        </div>
                      ))}
                    </div>
                  </details>
                </>
              )}
            </article>
          ))}
        </div>
        {subjects.some((s) => s.currentPercent === null) && (
          <>
            <div className="gp-sec"><h2>No marks yet</h2></div>
            <div className="gp-chips" style={{ flexWrap: "wrap" }}>
              {subjects.filter((s) => s.currentPercent === null).map((s) => (
                <span key={s.subject.id} className="gp-chip" style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Dot color={s.subject.color} /> {s.subject.name}</span>
              ))}
            </div>
          </>
        )}
        </>
      )}
      {confirmUi}
    </div>
  );
}

/** Tiny line chart, plain SVG. */
function Spark({ points, color, label }: { points: number[]; color: string; label: string }) {
  if (points.length < 2) return null;
  const w = 300, h = 60;
  const xy = points.map((p, i) => [(i / (points.length - 1)) * w, h - (p / 100) * h] as const);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} role="img" aria-label={`${label}: ${points.map(Math.round).join("%, ")}%`} preserveAspectRatio="none">
      <polyline points={xy.map(([x, y]) => `${x},${y}`).join(" ")} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      {xy.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={3.5} fill={color} vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}

function Habits() {
  const { data, error, loading } = useApi<Progress>("/api/progress?days=14");
  if (loading)
    return (
      <div className="st" style={{ gap: 16 }} aria-busy="true" aria-label="Loading">
        <div className="g pg-stats">{[0, 1, 2, 3].map((i) => <div key={i} className="c3"><Skeleton h={112} /></div>)}</div>
        <div className="g"><div className="c8"><Skeleton h={260} /></div><div className="c4"><Skeleton h={260} /></div></div>
      </div>
    );
  if (error || !data) return <ErrorNote>{error}</ErrorNote>;
  const max = Math.max(30, ...data.daily.map((d) => d.studyMinutes));
  const subjMax = Math.max(1, ...data.bySubject.map((s) => s.studyMinutes));
  const days14 = data.daily.reduce((t, d) => t + d.studyMinutes, 0);
  const best = data.daily.reduce((b, d) => (d.studyMinutes > b.studyMinutes ? d : b), data.daily[0]);
  // Headline totals sit in solid pastel tiles with Ink text (the one place pastels are allowed); a quiet total stays on Desk.
  const stat = (v: ReactNode, l: string, sub: string, tile?: string) => (
    <div className={`c3 t pg-stat${tile ? " solid" : ""}`} style={{ gap: 4, background: tile }}><span className="sm dm">{l}</span><span className="big roll" style={{ fontSize: 34 }}>{v}</span><span className="sm dm">{sub}</span></div>
  );
  return (
    <>
      <div className="g a pg-stats">
        {stat(<CountUp value={days14} format={fmtMin} />, "studied, 14 days", `${fmtMin(data.totals.studyMinutesThisWeek)} in the last 7`, "var(--lav)")}
        {stat(<CountUp value={data.totals.tasksDoneThisWeek} />, "homework done", "this week", "var(--orange)")}
        {stat(<CountUp value={data.totals.overdueTasks} />, "overdue", `${data.totals.openTasks} still open`)}
        {stat(<CountUp value={data.totals.streakDays} />, "day streak", data.totals.streakDays ? "keep it going" : "start one tonight")}
      </div>
      <div className="g a">
        <section className="c8 t">
          <div className="fx sp"><h2>Minutes studied per day</h2>{best && best.studyMinutes > 0 && <span className="sm dm">best: {new Date(`${best.date}T12:00:00`).toLocaleDateString("en", { weekday: "short", day: "numeric" })}, {fmtMin(best.studyMinutes)}</span>}</div>
          <div role="img" aria-label="Study minutes for the last 14 days" style={{ display: "grid", gridTemplateColumns: `repeat(${data.daily.length}, 1fr)`, gap: 8, alignItems: "end", height: 180 }}>
            {data.daily.map((d, k) => (
              <div key={d.date} title={`${d.date}: ${d.studyMinutes} min`} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, height: "100%", justifyContent: "flex-end" }}>
                <div className="pg-bar" style={{ height: `${(100 * d.studyMinutes) / max}%`, minHeight: d.studyMinutes ? 4 : 2, background: d.studyMinutes ? "var(--mint)" : "var(--raised)", animationDelay: `${k * 15}ms` }} />
                <span className="dm" style={{ fontSize: 11 }}>{new Date(`${d.date}T12:00:00`).toLocaleDateString("en", { weekday: "narrow" })}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="c4 t">
          <h2>By subject (14 days)</h2>
          {data.bySubject.map((s) => (
            <div key={s.subject.id} className="fx" style={{ flexWrap: "nowrap" }}>
              <span className="dot" style={{ background: s.subject.color }} />
              <span className="sm" style={{ width: 80, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.subject.name}</span>
              <div className="bar"><i style={{ width: `${(100 * s.studyMinutes) / subjMax}%`, background: s.subject.color }} /></div>
              <span className="sm dm" style={{ width: 48, textAlign: "right" }}>{fmtMin(s.studyMinutes)}</span>
            </div>
          ))}
          {!data.bySubject.length && <span className="sm dm">No study time yet.</span>}
          <div className="st" style={{ marginTop: "auto", gap: 8 }}>
            <span className="lb">Quiz scores</span>
            {data.quizScores.length < 2 ? <span className="sm dm">Take a couple of practice tests to see your trend.</span> : <Spark points={data.quizScores.map((q) => q.percent)} color="var(--mint)" label="Quiz scores" />}
          </div>
        </section>
      </div>
    </>
  );
}

/** Edit one mark inside the Cult UI popover. Saved as a percentage (score out of 100). */
function MarkEdit({ mark, onSaved }: { mark: { id: string; name: string; percent: number; taken_on: string | null }; onSaved: () => void }) {
  const { setOpen } = usePopover();
  const [name, setName] = useState(mark.name);
  const [pct, setPct] = useState(String(Math.round(mark.percent)));
  const [on, setOn] = useState(mark.taken_on ?? "");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(pct);
    if (!(n >= 0 && n <= 100)) return setErr("Enter a mark from 0 to 100.");
    setBusy(true);
    try {
      await api(`/api/grades/${mark.id}`, { method: "PATCH", body: { name: name.trim(), score: n, max_score: 100, ...(on ? { taken_on: on } : {}) } });
      setOpen(false);
      onSaved();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={save} style={{ display: "contents" }}>
      <label>Name<input className="gp-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required /></label>
      <label>Mark (%)<input className="gp-input" inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value)} required /></label>
      <label>Date<input className="gp-input" type="date" value={on} onChange={(e) => setOn(e.target.value)} /></label>
      {err && <span role="alert" className="gp-sub" style={{ color: "var(--pink)" }}>{err}</span>}
      <div className="pv-row">
        <button type="button" className="gp-btn" onClick={() => setOpen(false)}>Cancel</button>
        <button className="gp-btn gp-primary" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
      </div>
    </form>
  );
}

type PaperRow = { id: string; subject_id: string | null; paper: string; year: number; score: number | null; max_score: number; done_on: string; mistakes: { topic: string; marks: number }[] | null; subjects: { name: string; color: string } | null };

/** Paper marks and attempts logged in the Study space, per subject, each linking back into that subject's space. */
function StudySpace() {
  const { data, error, loading } = useApi<{ papers: PaperRow[] }>("/api/papers");
  const papers = (data?.papers ?? []).filter((p) => p.score !== null && p.subject_id);
  const by = new Map<string, { name: string; color: string; pcts: number[]; last: PaperRow; lost: Map<string, number> }>();
  for (const p of papers) {
    const g = by.get(p.subject_id!) ?? { name: p.subjects?.name ?? "Subject", color: p.subjects?.color ?? "var(--mint)", pcts: [] as number[], last: p, lost: new Map<string, number>() };
    g.pcts.push(Math.round((100 * (p.score ?? 0)) / p.max_score));
    (p.mistakes ?? []).forEach((m) => g.lost.set(m.topic, (g.lost.get(m.topic) ?? 0) + (m.marks || 0)));
    by.set(p.subject_id!, g);
  }
  const rows = [...by.entries()].map(([id, g]) => ({ id, ...g, avg: Math.round(g.pcts.reduce((a, b) => a + b, 0) / g.pcts.length) })).sort((a, b) => a.avg - b.avg);
  const weakest = rows[0];
  const topLost = weakest ? [...weakest.lost.entries()].sort((a, b) => b[1] - a[1])[0] : undefined;
  return (
    <section className="t a">
      <div className="fx sp" style={{ flexWrap: "wrap", gap: "8px 12px", alignItems: "center" }}><h2 style={{ margin: 0 }}>Paper marks</h2><Link href="/study" className="btn" style={{ minHeight: 40 }}>Open Study space →</Link></div>
      {error && <ErrorNote>{error}</ErrorNote>}
      {loading && !data ? <Rows n={3} h={44} /> : !rows.length ? (
        <p className="sm dm">No paper attempts yet. Log one in your <Link href="/study" style={{ color: "var(--mint)" }}>Study space</Link> and the marks show up here.</p>
      ) : (
        <div className="st" style={{ gap: 8 }}>
          {weakest && rows.length > 0 && (
            <p className="sm" style={{ margin: 0 }}>
              Revise next: <b>{weakest.name}</b>{topLost ? <> · {topLost[0]} ({topLost[1]} marks lost)</> : null}{" "}
              <WhyThis method="rules" steps={["Averaged your logged paper marks per subject.", `${weakest.name} has the lowest average (${weakest.avg}%).`, topLost ? `Within it, "${topLost[0]}" lost the most marks across your attempts.` : "No mistakes logged by topic yet, so no topic is named."]} limits="Only counts papers you logged with a score. A few attempts can swing the average." />
            </p>
          )}
          {rows.map((r) => (
            <Link key={r.id} href={`/study/${r.id}`} className="row" style={{ textDecoration: "none", color: "inherit" }}>
              <Dot color={r.color} />
              <b style={{ flex: 1 }}>{r.name}</b>
              <span className="sm dm">{r.pcts.length} attempt{r.pcts.length === 1 ? "" : "s"} · last {r.last.paper} {r.last.year}</span>
              <b style={{ color: r.avg >= 60 ? "var(--mint)" : "var(--orange)" }}>{r.avg}%</b>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
