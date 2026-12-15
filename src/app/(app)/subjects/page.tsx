"use client";
import { useConfirm } from "@/components/gp/confirm";
import Link from "next/link";
import { Fragment, useState } from "react";
import { api, fmtMin, useApi } from "@/lib/client";
import { Bar, Dot, ErrorNote, Skeleton } from "@/components/gp/ui";
import { Empty } from "@/components/gp/empty";
import { Select } from "@/components/gp/select";
import { Sheet } from "@/components/gp/sheet";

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
  const [confirmTopic, confirmTopicUi] = useConfirm();
  const removeTopic = async (t: Topic) => {
    if (!(await confirmTopic({ title: `Delete ${t.title}?`, detail: "Its progress goes too.", action: "Delete topic" }))) return;
    try {
      await api(`/api/topics/${t.id}`, { method: "DELETE" });
    } catch (e) {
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
  const [editing, setEditing] = useState<string | null>(null);
  const refresh = () => (reload(), topics.reload());

  const subjects = data?.subjects ?? [];
  return (
    <div className="st" style={{ gap: 16 }}>
      <div className="head">
        <div className="st" style={{ gap: 4 }}>
          <h1 className="ta"><span>Subjects</span></h1>
          <span className="dm">{subjects.length} subjects · {fmtMin(subjects.reduce((t, x) => t + x.minutesWeek, 0))} this week · tap a topic to rate how sure you feel</span>
        </div>
        <div className="fx">
          <span className="fx sm">
            {(["not_started", "in_progress", "covered"] as const).map((k) => (
              <span key={k} className="tag" style={{ background: k === "not_started" ? "var(--raised)" : k === "in_progress" ? "oklch(0.82 0.12 65 / .25)" : "oklch(0.88 0.08 180 / .2)", color: k === "not_started" ? "var(--dim)" : k === "in_progress" ? "var(--orange)" : "var(--mint)" }}>{RAG[k].label}</span>
            ))}
          </span>
          <button type="button" className="btn" aria-expanded={adding} onClick={() => setAdding(!adding)}>{adding ? "Close" : "Add subject"}</button>
        </div>
      </div>
      {adding && <SubjectForm onDone={() => (setAdding(false), refresh())} onError={setErr} />}
      <ErrorNote>{error || err}</ErrorNote>
      {loading ? (
        <div className="sj-grid" aria-busy="true" aria-label="Loading subjects">{[0, 1, 2, 3].map((i) => <Skeleton key={i} h={340} />)}</div>
      ) : subjects.length === 0 ? (
        <section className="t">
          <Empty mood="thinking" text="No subjects yet. Add one above, or scan your timetable and they fill in." cta="Scan timetable" href="/setup" />
        </section>
      ) : (
        <div className="sj-grid">
          {subjects.map((s) => {
            const full = topics.data?.subjects.find((x) => x.id === s.subject.id);
            const list = full?.topics ?? [];
            return (
              <article key={s.subject.id} className="t spot" style={{ viewTransitionName: `subj-${s.subject.id}` }}>
                <h2 style={{ fontSize: 20, display: "flex", alignItems: "center", gap: 8 }}><Dot color={s.subject.color} /><Link href={`/study/${s.subject.id}`} transitionTypes={["gp-fwd"]} className="sj-name">{s.subject.name}</Link></h2>
                <div className="sj-mastery">
                  <span className="sm dm">Mastery</span>
                  <Bar percent={s.mastery} color={s.mastery >= 60 ? "var(--mint)" : "var(--orange)"} />
                  <b className="num">{s.mastery}%</b>
                </div>
                <div className="fx" style={{ alignItems: "baseline", gap: 8 }}>
                  <span className="big roll" style={{ fontSize: 32 }}>{fmtMin(s.minutesWeek)}</span>
                  <span className="dm sm">/ {fmtMin(s.weeklyTarget)} this week</span>
                </div>
                <Bar percent={(100 * s.minutesWeek) / Math.max(1, s.weeklyTarget)} color={s.subject.color} />
                <span className="sr-only">Study time this week</span>
                <div className="fx" style={{ gap: 8 }}>
                  {list.map((t) => (
                    <Fragment key={t.id}>
                    <button type="button" onClick={() => cycle(s.subject.id, t)} className="tag" title={`${RAG[t.status].label}: tap to change`} style={{ border: 0, cursor: "pointer", minHeight: 30, background: t.status === "covered" ? "oklch(0.88 0.08 180 / .2)" : t.status === "in_progress" ? "oklch(0.82 0.12 65 / .25)" : "var(--raised)", color: t.status === "covered" ? "var(--mint)" : t.status === "in_progress" ? "var(--orange)" : "var(--text)", transition: "background .25s, color .25s, transform .15s" }}>
                      {t.title}
                    </button>
                    <button type="button" className="tag" aria-label={`Delete topic ${t.title}`} title="Delete topic" onClick={() => void removeTopic(t)} style={{ border: 0, cursor: "pointer", minHeight: 30, marginLeft: -6, background: "var(--raised)", color: "var(--dim)" }}>×</button>
                    </Fragment>
                  ))}
                  {!list.length && <span className="sm dm">No topics yet. Add them as your class reaches them.</span>}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, marginTop: "auto" }}>
                  {[
                    [`${s.homeworkDone}/${s.homeworkDone + s.homeworkOpen}`, "homework"],
                    [s.quizAverage === null ? "–" : `${s.quizAverage}%`, "quiz avg"],
                    [`${s.sharePercent}%`, "of week"],
                  ].map(([v, k]) => (
                    <div key={k} className="row" style={{ flexDirection: "column", alignItems: "flex-start", gap: 0, minHeight: 0, padding: 8 }}><b>{v}</b><span className="sm dm">{k}</span></div>
                  ))}
                </div>
                <AddTopics subjectId={s.subject.id} onAdded={topics.reload} onError={setErr} />
                <Link href={`/study/${s.subject.id}`} transitionTypes={["gp-fwd"]} className="btn" style={{ alignSelf: "flex-start" }}>Open study space</Link>
                {full && <button type="button" className="gp-btn" style={{ alignSelf: "flex-start" }} onClick={() => setEditing(full.id)}>Edit or delete</button>}
                {full && (
                  <Sheet open={editing === full.id} onOpenChange={(o) => setEditing(o ? full.id : null)} title={`Edit ${s.subject.name}`}>
                    <SubjectForm subject={full} onDone={() => (setEditing(null), refresh())} onError={setErr} />
                  </Sheet>
                )}
              </article>
            );
          })}
        </div>
      )}

      {subjects.length > 0 && (
        <section className="t a" style={{ flexDirection: "row", gap: 12, alignItems: "flex-end", flexWrap: "wrap" }}>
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
          <button type="button" className="gp-btn gp-primary" disabled={!log.subjectId} title={!log.subjectId ? "Choose a subject first" : undefined} onClick={save}>Log time</button>
          {msg && <span role="status" className="gp-dim">{msg}</span>}
        </section>
      )}
      {confirmTopicUi}
    </div>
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
      <input className="gp-input" style={{ flex: 1, minHeight: 40 }} maxLength={600} value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a topic" aria-label="Add topics" />
      <button className="gp-btn" style={{ minHeight: 40 }} disabled={busy || !text.trim()}>{busy ? "Adding…" : "Add"}</button>
    </form>
  );
}

const COLORS = ["#7C5CFF", "#3DDC97", "#FF8A3D", "#4CC9F0", "#FF5D8F", "#F9C74F", "#90BE6D", "#B388EB"];

/** Add a subject, or rename / recolour / set the target grade / delete an existing one. */
function SubjectForm({ subject, onDone, onError }: { subject?: { id: string; name: string; color: string; target_percent: number | null }; onDone: () => void; onError: (e: string) => void }) {
  const [confirm, confirmUi] = useConfirm();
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
  const remove = async () =>
    subject &&
    (await confirm({ title: `Delete ${subject.name}?`, detail: "Its topics, timetable slots and marks go too. Homework and notes stay.", action: "Delete subject" })) &&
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
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <button className="gp-btn gp-primary" disabled={busy || !f.name.trim()}>{subject ? "Save changes" : "Add subject"}</button>
        {subject && <button type="button" className="gp-btn" disabled={busy} onClick={remove}>Delete subject</button>}
      </div>
      {confirmUi}
    </form>
  );
}
