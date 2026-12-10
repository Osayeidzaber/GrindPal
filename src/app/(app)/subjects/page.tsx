"use client";
import { useState } from "react";
import { api, fmtMin, useApi } from "@/lib/client";
import { Bar, Dot, ErrorNote, PageHead, Rows } from "@/components/gp/ui";
import { Select } from "@/components/gp/select";

type Topic = { id: string; title: string; status: "not_started" | "in_progress" | "covered" };
type Subjects = { subjects: { id: string; name: string; color: string; target_percent: number | null; topics: Topic[] }[] };
// The red/amber/green map students make by hand: tap a topic to change how confident you are.
const RAG = {
  not_started: { label: "Not yet", bg: "var(--raised)", fg: "var(--dim)", next: "in_progress" },
  in_progress: { label: "Shaky", bg: "var(--orange)", fg: "var(--ink)", next: "covered" },
  covered: { label: "Solid", bg: "var(--mint)", fg: "var(--ink)", next: "not_started" },
} as const;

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
  const topics = useApi<Subjects>("/api/subjects");
  // Optimistic: recolour now, roll back if the save fails.
  const cycle = async (subjectId: string, t: Topic) => {
    if (!topics.data) return;
    const before = topics.data;
    const next = RAG[t.status].next;
    topics.setData({ subjects: before.subjects.map((s) => (s.id !== subjectId ? s : { ...s, topics: s.topics.map((x) => (x.id === t.id ? { ...x, status: next } : x)) })) });
    try {
      await api(`/api/topics/${t.id}`, { method: "PATCH", body: { status: next } });
    } catch (e) {
      topics.setData(before);
      setErr((e as Error).message);
    }
  };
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

  const [adding, setAdding] = useState(false);
  const refresh = () => (reload(), topics.reload());

  const subjects = data?.subjects ?? [];
  return (
    <>
      <PageHead title="Subjects" sub="How much you've studied each one, and which topics you're sure of.">
        <button type="button" className="gp-btn gp-primary" aria-expanded={adding} onClick={() => setAdding(!adding)}>Add subject</button>
      </PageHead>
      {adding && <SubjectForm onDone={() => (setAdding(false), refresh())} onError={setErr} />}
      <ErrorNote>{error || err}</ErrorNote>
      {loading ? (
        <Rows n={4} h={120} />
      ) : subjects.length === 0 ? (
        <p className="gp-dim">No subjects yet. Add one above, or scan your timetable from the Planner.</p>
      ) : (
        <div className="gp-grid gp-in">
          {subjects.map((s) => (
            <article key={s.subject.id} className="gp-tile gp-stack" style={{ gridColumn: "span 6", gap: 12, padding: 18 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <Dot color={s.subject.color} />
                <h2 className="gp-title" style={{ flex: 1, fontSize: 17 }}>{s.subject.name}</h2>
                <span style={{ fontWeight: 650, fontSize: 15 }}>{fmtMin(s.minutesWeek)}</span>
                <span className="gp-dim" style={{ fontSize: 13 }}>/ {fmtMin(s.weeklyTarget)}</span>
              </div>
              <Bar percent={(100 * s.minutesWeek) / Math.max(1, s.weeklyTarget)} color={s.subject.color} />
              {(() => {
                const list = topics.data?.subjects.find((x) => x.id === s.subject.id)?.topics ?? [];
                return (
                  <details className="gp-details">
                    <summary>
                      <span style={{ color: s.mastery >= 60 ? "var(--mint)" : "var(--orange)", fontWeight: 650 }}>{s.mastery}% mastery</span>
                      <span className="gp-dim"> · {s.topicsCovered}/{s.topicsTotal} topics · {s.homeworkOpen} open</span>
                    </summary>
                    <div className="gp-stack" style={{ gap: 12, paddingTop: 12 }}>
                      <dl style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8, margin: 0 }}>
                        {[
                          ["Homework done", s.homeworkDone],
                          ["Still open", s.homeworkOpen],
                          ["Share of week", `${s.sharePercent}%`],
                          ["Quiz average", s.quizAverage === null ? "–" : `${s.quizAverage}%`],
                        ].map(([k, v]) => (
                          <div key={k as string} style={{ padding: 10, borderRadius: 12, background: "var(--raised)" }}>
                            <dd style={{ margin: 0, fontSize: 18, fontWeight: 650 }}>{v}</dd>
                            <dt className="gp-dim" style={{ fontSize: 11, marginTop: 2 }}>{k}</dt>
                          </div>
                        ))}
                      </dl>
                      <span className="gp-dim" style={{ fontSize: 13 }}>
                        {list.length ? "Topics: tap to rate how sure you feel" : "No topics yet. Add them as your class reaches them."}
                      </span>
                      {list.length > 0 && (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                          {list.map((t) => (
                            <button key={t.id} type="button" onClick={() => cycle(s.subject.id, t)} className="gp-tag" title={`${RAG[t.status].label}: tap to change`} style={{ background: "var(--raised)", color: RAG[t.status].bg === "var(--raised)" ? "var(--dim)" : RAG[t.status].bg, border: 0, cursor: "pointer", minHeight: 32, transition: "background .25s, color .25s" }}>
                              {t.title}
                            </button>
                          ))}
                        </div>
                      )}
                      <AddTopics subjectId={s.subject.id} onAdded={topics.reload} onError={setErr} />
                      {(() => {
                        const full = topics.data?.subjects.find((x) => x.id === s.subject.id);
                        return full ? (
                          <details className="gp-details">
                            <summary className="gp-dim">Edit or delete {s.subject.name}</summary>
                            <SubjectForm subject={full} onDone={refresh} onError={setErr} />
                          </details>
                        ) : null;
                      })()}
                    </div>
                  </details>
                );
              })()}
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
          <div className="gp-label">
            Subject
            <Select label="Subject" placeholder="Choose…" value={log.subjectId} onChange={(subjectId) => setLog({ ...log, subjectId })} options={subjects.map((s) => ({ value: s.subject.id, label: s.subject.name }))} />
          </div>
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

/** Type topics as you reach them: "Waves, Energy" or one per line. */
function AddTopics({ subjectId, onAdded, onError }: { subjectId: string; onAdded: () => void; onError: (e: string) => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const add = async () => {
    const titles = text.split(/[,\n]/).map((t) => t.trim()).filter(Boolean);
    if (!titles.length) return;
    setBusy(true);
    try {
      await api("/api/topics", { body: { subject_id: subjectId, titles } });
      setText("");
      onAdded();
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form style={{ display: "flex", gap: 8 }} onSubmit={(e) => (e.preventDefault(), add())}>
      <input className="gp-input" style={{ flex: 1, minHeight: 40 }} maxLength={600} value={text} onChange={(e) => setText(e.target.value)} placeholder="Add topics, e.g. Waves, Energy" aria-label="Add topics" />
      <button className="gp-btn" style={{ minHeight: 40 }} disabled={busy || !text.trim()}>{busy ? "Adding…" : "Add"}</button>
    </form>
  );
}

const COLORS = ["#7C5CFF", "#3DDC97", "#FF8A3D", "#4CC9F0", "#FF5D8F", "#F9C74F", "#90BE6D", "#B388EB"];

/** Add a subject, or rename / recolour / set the target grade / delete an existing one. */
function SubjectForm({ subject, onDone, onError }: { subject?: { id: string; name: string; color: string; target_percent: number | null }; onDone: () => void; onError: (e: string) => void }) {
  const [f, setF] = useState({ name: subject?.name ?? "", color: subject?.color ?? COLORS[0], target: subject?.target_percent ? String(subject.target_percent) : "" });
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
      onDone();
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const target = f.target ? Number(f.target) : null;
  const submit = () =>
    run(() =>
      subject
        ? api(`/api/subjects/${subject.id}`, { method: "PATCH", body: { name: f.name, color: f.color, target_percent: target } })
        : api("/api/subjects", { body: { name: f.name, color: f.color, ...(target ? { target_percent: target } : {}) } }),
    );
  const remove = () =>
    subject &&
    confirm(`Delete ${subject.name}? Its topics, timetable slots and marks go too. Homework and notes stay.`) &&
    run(() => api(`/api/subjects/${subject.id}`, { method: "DELETE" }));
  return (
    <form className={subject ? "gp-stack" : "gp-tile gp-reveal gp-stack"} style={{ paddingTop: subject ? 12 : undefined }} onSubmit={(e) => (e.preventDefault(), submit())}>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
        <label className="gp-label" style={{ flex: "1 1 200px" }}>
          Name
          <input className="gp-input" required maxLength={60} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Chemistry" />
        </label>
        <label className="gp-label">
          Target mark (%)
          <input className="gp-input" type="number" min={1} max={100} value={f.target} onChange={(e) => setF({ ...f, target: e.target.value })} style={{ width: 130 }} placeholder="e.g. 80" />
        </label>
      </div>
      <div role="radiogroup" aria-label="Colour" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {COLORS.map((c) => (
          <button key={c} type="button" role="radio" aria-checked={f.color.toLowerCase() === c.toLowerCase()} aria-label={`Colour ${c}`} onClick={() => setF({ ...f, color: c })}
            style={{ width: 44, height: 44, borderRadius: 999, background: c, border: f.color.toLowerCase() === c.toLowerCase() ? "3px solid var(--text)" : "3px solid transparent", cursor: "pointer" }} />
        ))}
      </div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button className="gp-btn gp-primary" disabled={busy || !f.name.trim()}>{subject ? "Save changes" : "Add subject"}</button>
        {subject && <button type="button" className="gp-btn" disabled={busy} onClick={remove}>Delete subject</button>}
      </div>
    </form>
  );
}
