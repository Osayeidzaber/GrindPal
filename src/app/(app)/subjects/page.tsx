"use client";
import { useState } from "react";
import { api, fmtMin, useApi } from "@/lib/client";
import { Bar, Dot, ErrorNote, PageHead, Rows } from "@/components/gp/ui";

type Study = {
  subjects: {
    subject: { id: string; name: string; color: string };
    minutesToday: number;
    minutesWeek: number;
    minutesTotal: number;
    weeklyTarget: number;
    homeworkDone: number;
    homeworkOpen: number;
    topicsCovered: number;
    topicsTotal: number;
    quizAverage: number | null;
    mastery: number;
    sharePercent: number;
  }[];
  nextUp: { subject: { id: string; name: string }; reasons: string[] }[];
};

export default function Subjects() {
  const { data, error, loading, reload } = useApi<Study>("/api/study");
  const [log, setLog] = useState({ subjectId: "", minutes: 30 });
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const save = async () => {
    setErr(null);
    try {
      await api("/api/study/log", { body: log });
      setMsg(`Logged ${log.minutes} min.`);
      reload();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const subjects = data?.subjects ?? [];
  return (
    <>
      <PageHead title="Subjects" sub="How much you've studied each one, and how much of the syllabus is done." />
      <ErrorNote>{error || err}</ErrorNote>
      {loading ? (
        <Rows n={4} h={120} />
      ) : subjects.length === 0 ? (
        <p className="gp-dim">No subjects yet. Scan your timetable in setup first.</p>
      ) : (
        <div className="gp-grid gp-in">
          {subjects.map((s) => (
            <article key={s.subject.id} className="gp-tile gp-stack" style={{ gridColumn: "span 6", gap: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <Dot color={s.subject.color} />
                <h2 className="gp-title" style={{ flex: 1 }}>{s.subject.name}</h2>
                <span className="gp-dim" style={{ fontSize: 13 }}>{s.sharePercent}% of your week</span>
              </div>
              <div style={{ display: "flex", alignItems: "flex-end", gap: 24, flexWrap: "wrap" }}>
                <div>
                  <div className="gp-big" style={{ fontSize: 48 }}>{fmtMin(s.minutesWeek)}</div>
                  <div className="gp-dim" style={{ fontSize: 13, marginTop: 4 }}>this week, of {fmtMin(s.weeklyTarget)}</div>
                </div>
                <div>
                  <div className="gp-big" style={{ fontSize: 48, color: s.mastery >= 60 ? "var(--mint)" : "var(--orange)" }}>{s.mastery}%</div>
                  <div className="gp-dim" style={{ fontSize: 13, marginTop: 4 }}>mastery</div>
                </div>
              </div>
              <Bar percent={(100 * s.minutesWeek) / Math.max(1, s.weeklyTarget)} color={s.subject.color} />
              <dl style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8, margin: 0 }}>
                {[
                  ["Homework done", s.homeworkDone],
                  ["Still open", s.homeworkOpen],
                  ["Topics covered", `${s.topicsCovered}/${s.topicsTotal}`],
                  ["Quiz average", s.quizAverage === null ? "–" : `${s.quizAverage}%`],
                ].map(([k, v]) => (
                  <div key={k as string} style={{ padding: 12, borderRadius: 14, background: "var(--raised)" }}>
                    <dd style={{ margin: 0, fontSize: 22, fontWeight: 650 }}>{v}</dd>
                    <dt className="gp-dim" style={{ fontSize: 12, marginTop: 2 }}>{k}</dt>
                  </div>
                ))}
              </dl>
            </article>
          ))}
        </div>
      )}

      {subjects.length > 0 && (
        <section className="gp-tile" style={{ display: "flex", gap: 12, alignItems: "flex-end", flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 220px" }}>
            <h2 className="gp-title">Studied without the timer?</h2>
            <p className="gp-dim" style={{ fontSize: 14, marginTop: 4 }}>At tuition or the library, log it here so it counts.</p>
          </div>
          <label className="gp-label">
            Subject
            <select className="gp-input" value={log.subjectId} onChange={(e) => setLog({ ...log, subjectId: e.target.value })}>
              <option value="">Choose…</option>
              {subjects.map((s) => (
                <option key={s.subject.id} value={s.subject.id}>{s.subject.name}</option>
              ))}
            </select>
          </label>
          <label className="gp-label">
            Minutes
            <input type="number" className="gp-input" min={5} max={180} step={5} value={log.minutes} onChange={(e) => setLog({ ...log, minutes: Number(e.target.value) })} style={{ width: 110 }} />
          </label>
          <button type="button" className="gp-btn gp-primary" disabled={!log.subjectId} onClick={save}>Log time</button>
          {msg && <span role="status" className="gp-dim">{msg}</span>}
        </section>
      )}
    </>
  );
}
