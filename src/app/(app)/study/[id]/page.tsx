"use client";
import { batchBySize, checkSize, shrinkImage } from "@/lib/shrink";
import { ReadAloud } from "@/components/gp/read-aloud";
import { Chapters } from "@/components/gp/chapters";
import { SelectBar } from "@/components/gp/select-bar";
import { Crumbs } from "@/components/gp/crumbs";
import "../study.css";
import { SavedByPal } from "@/components/gp/saved-by-pal";
import Link from "next/link";
import { use, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { api, useApi } from "@/lib/client";
import { Dot, ErrorNote, Rows } from "@/components/gp/ui";
import { MicButton } from "@/components/gp/mic";
import { Empty } from "@/components/gp/empty";
import { Pal } from "@/components/gp/pal";
import { Select } from "@/components/gp/select";
import { useConfirm } from "@/components/gp/confirm";
import { DOC_KINDS, SESSIONS, gradeOf, isDue, isNational, levelName, today, type DocKind } from "@/lib/study";

type Topic = { id: string; title: string; status: "not_started" | "in_progress" | "covered" };
type Subj = { id: string; name: string; color: string; level: string | null; syllabus_code: string | null; topics: Topic[] };
type Doc = { id: string; subject_id: string; kind: DocKind; title: string; year: number | null; session: string | null; code: string | null; max_score: number | null; limit_minutes: number | null; url: string | null; file_name: string | null; file_size: number | null; mime: string | null; topics: string[]; created_at: string };
type Mistake = { topic: string; note: string; marks: number };
type Attempt = { id: string; subject_id: string | null; doc_id: string | null; paper: string; year: number; session: string; score: number | null; max_score: number; minutes: number | null; limit_minutes: number | null; thresholds: Record<string, number>; mistakes: Mistake[]; done_on: string };
type Note = { id: string; subject_id: string | null; topic: string | null; parent_id: string | null; paper_id: string | null; review_box: number; next_review: string | null; title: string; content: string; updated_at: string };
type Tab = "overview" | "papers" | "notes" | "topics" | "revise";

const pct = (a: Attempt) => Math.round((100 * (a.score ?? 0)) / a.max_score);
const docLabel = (d: Doc) => [d.code, d.session, d.year].filter(Boolean).join(" · ");

/** One subject's study space: papers, attempts, notes, topics and spaced revision, all in one place. */
export default function SubjectSpace({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const subs = useApi<{ subjects: Subj[] }>("/api/subjects");
  const me = useApi<{ profile: { level?: string | null; curriculum?: string | null } }>("/api/me");
  const docsQ = useApi<{ docs: Doc[] }>(`/api/study-papers?subject=${id}`);
  const attQ = useApi<{ papers: Attempt[] }>("/api/papers");
  const notesQ = useApi<{ notes: Note[] }>(`/api/notes?subject=${id}`);
  const [tab, setTab] = useState<Tab>("overview");
  const [err, setErr] = useState<string | null>(null);
  const [logFor, setLogFor] = useState<Doc | null>(null);
  const [openNote, setOpenNote] = useState<string | null>(null);

  const subject = subs.data?.subjects.find((s) => s.id === id);
  const level = subject?.level ?? me.data?.profile.level ?? null;
  const docs = docsQ.data?.docs ?? [];
  const attempts = useMemo(() => (attQ.data?.papers ?? []).filter((a) => a.subject_id === id), [attQ.data, id]);
  const notes = notesQ.data?.notes ?? [];
  const refresh = () => (docsQ.reload(), attQ.reload(), notesQ.reload(), subs.reload());

  // Rules: marks lost per topic across every attempt.
  const lost = useMemo(() => {
    const m = new Map<string, number>();
    attempts.forEach((a) => (a.mistakes ?? []).forEach((x) => m.set(x.topic, (m.get(x.topic) ?? 0) + (x.marks || 0))));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [attempts]);
  const scored = attempts.filter((a) => a.score !== null).sort((a, b) => a.done_on.localeCompare(b.done_on));
  const avg = scored.length ? Math.round(scored.reduce((t, a) => t + pct(a), 0) / scored.length) : null;
  const recent = scored.slice(-3), before = scored.slice(-6, -3);
  const trend = recent.length && before.length ? Math.round(recent.reduce((t, a) => t + pct(a), 0) / recent.length - before.reduce((t, a) => t + pct(a), 0) / before.length) : null;
  const dueNotes = notes.filter(isDue);
  const unsat = docs.filter((d) => d.kind !== "mark_scheme" && !attempts.some((a) => a.doc_id === d.id));
  const redo = docs.filter((d) => {
    const mine = attempts.filter((a) => a.doc_id === d.id && a.score !== null);
    return mine.length && pct(mine[0]) < 60;
  });

  if (subs.loading) return <Rows n={4} h={120} />;
  if (!subject) return (
    <section className="t ss-empty"><Pal state="sad" size={72} /><b>That subject isn&apos;t here.</b><Link href="/study" className="btn">Back to study space</Link></section>
  );

  const palLine = !docs.length && !attempts.length
    ? "Start by adding one past paper. Upload the PDF or paste a link, and I'll keep track from there."
    : dueNotes.length
      ? `${dueNotes.length} note${dueNotes.length > 1 ? "s are" : " is"} due. Five minutes of recall now saves an hour next month.`
      : lost.length
        ? `${lost[0][0]} has cost you ${lost[0][1]} marks so far. That's the topic to fix next.`
        : unsat.length
          ? `"${unsat[0].title}" is waiting. Sit it timed, then mark it honestly.`
          : "Everything's logged. Add another paper to keep the streak going.";

  const TABS: [Tab, string, number | null][] = [
    ["overview", "Overview", null], ["papers", "Papers", docs.length], ["notes", "Notes", notes.length], ["topics", "Chapters", subject.topics.length || null], ["revise", "Revise", dueNotes.length + redo.length || null],
  ];

  return (
    <div className="st" style={{ gap: 16 }}>
      <Crumbs items={[{ href: "/dashboard", label: "Today" }, { href: "/study", label: "Study space" }, { label: subject.name }]} />
      <section className="t ss-hero" style={{ viewTransitionName: `subj-${subject.id}` }}>
        <Pal state={dueNotes.length ? "focus" : lost.length ? "thinking" : "welcome"} size={72} />
        <div className="st" style={{ gap: 4 }}>
          <h1 className="ta" style={{ display: "flex", alignItems: "center", gap: 12 }}><Dot color={subject.color} /><span>{subject.name}</span></h1>
          <span className="sm dm">{[levelName(level), subject.syllabus_code].filter(Boolean).join(" · ")}</span>
          <p style={{ maxWidth: 560 }}>{palLine}</p>
        </div>
        <div className="ss-stats" style={{ minWidth: 260 }}>
          <div className="ss-stat"><b>{avg === null ? "–" : `${avg}%`}</b><span className="sm dm">average</span></div>
          <div className="ss-stat"><b>{avg === null ? "–" : scored.length === 1 ? gradeOf(pct(scored[0]), level, scored[0].thresholds, scored[0].max_score).grade : gradeOf(avg, level).grade}</b><span className="sm dm">{isNational(level) ? "grade" : "rough grade"}</span></div>
          <div className="ss-stat"><b style={{ color: trend === null ? undefined : trend >= 0 ? "var(--mint)" : "var(--orange)" }}>{trend === null ? "–" : `${trend > 0 ? "+" : ""}${trend}`}</b><span className="sm dm">trend</span></div>
        </div>
      </section>

      <div className="ss-tabs" role="tablist" aria-label="Subject sections">
        {TABS.map(([k, label, n]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{label}{n ? <span className="n">{n}</span> : null}</button>
        ))}
      </div>
      <ErrorNote>{err || docsQ.error || notesQ.error || attQ.error}</ErrorNote>

      {logFor && <LogAttempt doc={logFor} subject={subject} level={level} curriculum={me.data?.profile.curriculum ?? null} onClose={() => setLogFor(null)} onSaved={() => (setLogFor(null), refresh(), toast("Attempt logged. Pal's updated your progress."))} onError={setErr} />}

      {tab === "overview" && (
        <div className="g">
          <section className="t c7">
            <h2>Score history</h2>
            {scored.length ? <History attempts={scored} docs={docs} level={level} color={subject.color} /> : <p className="dm sm">No attempts yet. Open Papers, pick one and press <b>Log attempt</b>.</p>}
          </section>
          <section className="t c5">
            <h2>Where the marks go</h2>
            {lost.length ? lost.slice(0, 6).map(([t, m]) => (
              <div key={t} className="st" style={{ gap: 4 }}>
                <div className="fx sp sm"><b>{t}</b><span className="dm">−{m} marks</span></div>
                <div className="ss-heat"><i style={{ width: `${(100 * m) / lost[0][1]}%` }} /></div>
              </div>
            )) : <p className="dm sm">When you log an attempt, note which topics lost marks. The ones that keep costing you show up here.</p>}
          </section>
          <section className="t c12">
            <div className="fx sp"><h2>Next up</h2><button type="button" className="btn" onClick={() => setTab("revise")}>Open revise</button></div>
            <div className="ss-grid">
              {unsat.slice(0, 2).map((d) => <div key={d.id} className="ss-due"><span className={`ss-kind ${d.kind}`}>{DOC_KINDS.find((k) => k.id === d.kind)?.short}</span><span className="st" style={{ flex: 1, gap: 0 }}><b className="sm">{d.title}</b><span className="sm dm">Not sat yet</span></span><button type="button" className="btn" onClick={() => setLogFor(d)}>Log</button></div>)}
              {dueNotes.slice(0, 2).map((n) => <div key={n.id} className="ss-due"><span className="tag" style={{ color: "var(--orange)" }}>Due</span><b className="sm" style={{ flex: 1 }}>{n.title}</b><button type="button" className="btn" onClick={() => setTab("revise")}>Recall</button></div>)}
              {!unsat.length && !dueNotes.length && <p className="dm sm">Nothing waiting. Add a paper or write a note.</p>}
            </div>
          </section>
          <div className="c12"><SavedByPal subjectId={subject.id} title={`Saved by Pal · ${subject.name}`} /></div>
        </div>
      )}

      {tab === "papers" && <Papers subject={subject} level={level} docs={docs} attempts={attempts} onLog={setLogFor} onChanged={refresh} onError={setErr} />}
      {tab === "notes" && <Notes subject={subject} docs={docs} notes={notes} open={openNote} setOpen={setOpenNote} onChanged={() => notesQ.reload()} onError={setErr} />}
      {tab === "topics" && <Chapters subjectId={subject.id} subjectName={subject.name} />}
      {tab === "topics" && <Topics subject={subject} docs={docs} notes={notes} lost={lost} onOpenNote={(nid) => (setOpenNote(nid), setTab("notes"))} onChanged={() => subs.reload()} onError={setErr} />}
      {tab === "revise" && <Revise due={dueNotes} notes={notes} redo={redo} unsat={unsat} lost={lost} onLog={setLogFor} onChanged={() => notesQ.reload()} onError={setErr} />}
    </div>
  );
}

function History({ attempts, docs, level, color }: { attempts: Attempt[]; docs: Doc[]; level: string | null; color: string }) {
  const last = attempts.slice(-12);
  return (
    <div className="st" style={{ gap: 12 }}>
      <div className="ss-spark" style={{ height: 90 }} role="img" aria-label={`Scores: ${last.map(pct).join(", ")} percent`}>
        {last.map((a, i) => <i key={a.id} title={`${a.paper}: ${pct(a)}%`} style={{ height: `${Math.max(6, pct(a))}%`, background: color, animationDelay: `${i * 40}ms`, maxWidth: 28 }} />)}
      </div>
      {[...attempts].reverse().slice(0, 6).map((a) => {
        const d = docs.find((x) => x.id === a.doc_id);
        const g = gradeOf(pct(a), level, a.thresholds, a.max_score);
        return (
          <div key={a.id} className="row" style={{ minHeight: 40 }}>
            <span className="tag" style={{ background: color, color: "var(--ink)" }}>{g.grade}</span>
            <span className="st" style={{ flex: 1, gap: 0 }}><b className="sm">{d?.title ?? a.paper}</b><span className="sm dm">{new Date(`${a.done_on}T12:00:00`).toLocaleDateString("en", { day: "numeric", month: "short" })}{a.minutes ? ` · ${a.minutes} min` : ""}</span></span>
            <b>{a.score}/{a.max_score}</b>
          </div>
        );
      })}
    </div>
  );
}

function Papers({ subject, level, docs, attempts, onLog, onChanged, onError }: { subject: Subj; level: string | null; docs: Doc[]; attempts: Attempt[]; onLog: (d: Doc) => void; onChanged: () => void; onError: (e: string) => void }) {
  const [confirm, confirmUi] = useConfirm();
  const [adding, setAdding] = useState(docs.length === 0);
  const [filter, setFilter] = useState<"all" | DocKind>("all");
  const shown = docs.filter((d) => filter === "all" || d.kind === filter);
  const del = async (d: Doc) => {
    if (!(await confirm({ title: `Delete "${d.title}"?`, detail: "The file goes. Attempts you logged keep their marks.", action: "Delete" }))) return;
    try {
      await api(`/api/study-papers/${d.id}`, { method: "DELETE" });
      onChanged();
    } catch (e) {
      onError((e as Error).message);
    }
  };
  return (
    <div className="st" style={{ gap: 12 }}>
      {confirmUi}
      <div className="fx sp">
        <div className="ss-tabs" role="tablist" aria-label="Filter papers">
          {([["all", "All"], ...DOC_KINDS.map((k) => [k.id, k.name])] as [string, string][]).map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={filter === k} onClick={() => setFilter(k as never)}>{l}</button>
          ))}
        </div>
        <button type="button" className="btn pri" aria-expanded={adding} onClick={() => setAdding(!adding)}>Add paper</button>
      </div>
      {adding && <AddDoc subject={subject} level={level} onDone={() => (setAdding(false), onChanged())} onError={onError} />}
      {shown.length === 0 && !adding && <section className="t"><Empty mood="thinking" small text="Nothing here yet. Add a past paper or a link to start this list." /></section>}
      <div className="st" style={{ gap: 8 }}>
        {shown.map((d) => {
          const mine = attempts.filter((a) => a.doc_id === d.id && a.score !== null);
          const ms = d.kind !== "mark_scheme" ? docs.find((x) => x.kind === "mark_scheme" && x.code && x.code === d.code && x.year === d.year && x.session === d.session) : null;
          return (
            <div key={d.id} className="ss-doc">
              <span className={`ss-kind ${d.kind}`} aria-hidden>{DOC_KINDS.find((k) => k.id === d.kind)?.short}</span>
              <div className="st" style={{ gap: 4, minWidth: 0 }}>
                <b>{d.title}</b>
                <span className="sm dm">{[docLabel(d), d.max_score ? `${d.max_score} marks` : null, d.limit_minutes ? `${d.limit_minutes} min` : null].filter(Boolean).join(" · ") || DOC_KINDS.find((k) => k.id === d.kind)?.name}</span>
                <div className="ss-attempts">
                  {d.topics.map((t) => <span key={t} className="ss-att">{t}</span>)}
                  {mine.map((a) => <span key={a.id} className="ss-att" style={{ background: pct(a) >= 70 ? "var(--mint)" : pct(a) >= 50 ? "var(--orange)" : "var(--pink)", color: "var(--ink)" }}>{pct(a)}% · {gradeOf(pct(a), level, a.thresholds, a.max_score).grade}</span>)}
                </div>
              </div>
              <div className="fx" style={{ justifyContent: "flex-end" }}>
                {(d.file_name || d.url) && <a className="btn" href={`/api/study-papers/${d.id}/file`} target="_blank" rel="noopener noreferrer">{d.file_name ? "Open" : "Link"}</a>}
                {ms && <a className="btn" href={`/api/study-papers/${ms.id}/file`} target="_blank" rel="noopener noreferrer">Mark scheme</a>}
                {d.kind !== "mark_scheme" && <button type="button" className="btn pri" onClick={() => onLog(d)}>Log attempt</button>}
                <button type="button" className="copy" onClick={() => del(d)}>Delete</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AddDoc({ subject, level, onDone, onError }: { subject: Subj; level: string | null; onDone: () => void; onError: (e: string) => void }) {
  const nat = isNational(level);
  const sessions = nat ? SESSIONS.national : SESSIONS.board;
  const [f, setF] = useState({ kind: "past_paper" as DocKind, title: "", year: String(new Date().getFullYear() - 1), session: sessions[0].label, code: subject.syllabus_code ?? "", max_score: "", limit_minutes: "", url: "", topics: "" });
  const [file, setFile] = useState<File | null>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const autoTitle = `${subject.name} ${f.code ? f.code + " " : ""}${f.session} ${f.year}`.trim();
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const meta = {
      subject_id: subject.id, kind: f.kind, title: (f.title.trim() || autoTitle).slice(0, 120),
      year: f.year ? Number(f.year) : null, session: f.session || null, code: f.code.trim() || null,
      max_score: f.max_score ? Number(f.max_score) : null, limit_minutes: f.limit_minutes ? Number(f.limit_minutes) : null,
      url: !file && f.url.trim() ? f.url.trim() : null,
      topics: f.topics.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 30),
    };
    try {
      if (file) {
        const fd = new FormData();
        const small = await shrinkImage(file);
        checkSize(small, "That paper");
        fd.set("file", small);
        fd.set("meta", JSON.stringify(meta));
        await api("/api/study-papers/upload", { body: fd });
      } else {
        await api("/api/study-papers", { body: meta });
      }
      toast("Paper saved to your space.");
      onDone();
    } catch (err) {
      onError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <form className="t ss-form" onSubmit={submit}>
      <div className="ss-field">Type
        <Select label="Type" value={f.kind} onChange={(v) => setF({ ...f, kind: v as typeof f.kind })} options={DOC_KINDS.map((k) => ({ value: k.id, label: k.name }))} />
      </div>
      <div className="ss-field">{nat ? "Exam" : "Session"}
        <Select label={nat ? "Exam" : "Session"} value={f.session} onChange={(v) => setF({ ...f, session: v })} options={sessions.map((s) => ({ value: s.label, label: s.label }))} />
      </div>
      <label>Year<input className="in" type="number" min={1990} max={2100} value={f.year} onChange={set("year")} /></label>
      <label>{nat ? "Board / school" : "Paper code"}<input className="in" maxLength={20} placeholder={nat ? "e.g. Dhaka" : "e.g. 9702/22"} value={f.code} onChange={set("code")} /></label>
      <label>Total marks<input className="in" type="number" min={1} max={1000} placeholder="e.g. 80" value={f.max_score} onChange={set("max_score")} /></label>
      <label>Time allowed (min)<input className="in" type="number" min={1} max={600} placeholder="e.g. 90" value={f.limit_minutes} onChange={set("limit_minutes")} /></label>
      <label className="wide">Title<input className="in" maxLength={120} placeholder={autoTitle} value={f.title} onChange={set("title")} /></label>
      <label className="wide">Topics it covers (comma separated)<input className="in" maxLength={600} placeholder="e.g. Kinematics, Moments, Waves" value={f.topics} onChange={set("topics")} /></label>
      <div className="wide ss-drop" data-over={over} role="button" tabIndex={0} onClick={() => input.current?.click()} onKeyDown={(e) => e.key === "Enter" && input.current?.click()}
        onDragOver={(e) => (e.preventDefault(), setOver(true))} onDragLeave={() => setOver(false)} onDrop={(e) => (e.preventDefault(), setOver(false), e.dataTransfer.files[0] && setFile(e.dataTransfer.files[0]))}>
        <b>{file ? file.name : "Drop the PDF or a photo here"}</b>
        <span className="sm dm">{file ? `${(file.size / 1024 / 1024).toFixed(1)} MB · tap to change` : "PDF, JPG, PNG or WEBP, up to 15 MB. Stored privately."}</span>
        <input ref={input} type="file" hidden accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </div>
      {!file && <label className="wide">…or paste a link<input className="in" type="url" maxLength={600} placeholder="https://" value={f.url} onChange={set("url")} /></label>}
      <div className="fx wide"><button className="btn pri" disabled={busy}>{busy ? (file ? "Uploading…" : "Saving…") : "Save paper"}</button>{file && <button type="button" className="copy" onClick={() => setFile(null)}>Remove file</button>}</div>
    </form>
  );
}

function LogAttempt({ doc, subject, level, curriculum, onClose, onSaved, onError }: { doc: Doc; subject: Subj; level: string | null; curriculum: string | null; onClose: () => void; onSaved: () => void; onError: (e: string) => void }) {
  const [f, setF] = useState({ score: "", max: doc.max_score ? String(doc.max_score) : "", minutes: "", done_on: today() });
  const [mistakes, setMistakes] = useState<Mistake[]>([]);
  const [m, setM] = useState({ topic: doc.topics[0] ?? "", marks: "1", note: "" });
  const [busy, setBusy] = useState(false);
  const score = Number(f.score), max = Number(f.max);
  const live = f.score !== "" && max > 0 && score <= max ? Math.round((100 * score) / max) : null;
  const topicOptions = [...new Set([...doc.topics, ...subject.topics.map((t) => t.title)])];
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!(max > 0) || f.score === "" || score > max) return onError("Enter your score and the total marks.");
    setBusy(true);
    const sessionMap: Record<string, string> = { "May/June": "may_june", "Oct/Nov": "oct_nov", "Feb/Mar": "feb_mar", January: "jan", "Board exam": "annual", "School test": "test", "Test / pre-test": "test", "Model test": "other" };
    try {
      await api("/api/papers", { body: {
        subject_id: subject.id, doc_id: doc.id,
        board: isNational(level) ? "national_bd" : curriculum === "edexcel" ? "edexcel" : curriculum === "cambridge" ? "cambridge" : "other",
        code: doc.code, year: doc.year ?? new Date().getFullYear(), session: sessionMap[doc.session ?? ""] ?? (doc.kind === "test_paper" ? "test" : "other"),
        paper: doc.title.slice(0, 60), score, max_score: max, minutes: f.minutes ? Number(f.minutes) : null, limit_minutes: doc.limit_minutes,
        mistakes, done_on: f.done_on,
      } });
      onSaved();
    } catch (err) {
      onError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="t" onSubmit={submit} style={{ borderColor: "var(--mint)" }}>
      <div className="fx sp"><h2>Log attempt: {doc.title}</h2><button type="button" className="copy" onClick={onClose}>Cancel</button></div>
      <div className="ss-form">
        <label>Your marks<input className="in" type="number" min={0} step="0.5" required value={f.score} onChange={(e) => setF({ ...f, score: e.target.value })} autoFocus /></label>
        <label>Out of<input className="in" type="number" min={1} required value={f.max} onChange={(e) => setF({ ...f, max: e.target.value })} /></label>
        <label>Minutes taken{doc.limit_minutes ? ` (limit ${doc.limit_minutes})` : ""}<input className="in" type="number" min={1} max={600} value={f.minutes} onChange={(e) => setF({ ...f, minutes: e.target.value })} /></label>
        <label>Date<input className="in" type="date" max={today()} value={f.done_on} onChange={(e) => setF({ ...f, done_on: e.target.value })} /></label>
      </div>
      {live !== null && (
        <div className="fx" style={{ gap: 12 }}>
          <span className="big" style={{ fontSize: 34, color: live >= 70 ? "var(--mint)" : live >= 50 ? "var(--orange)" : "var(--pink)" }}>{live}%</span>
          <span className="tag" style={{ background: subject.color, color: "var(--ink)", fontSize: 14 }}>{gradeOf(live, level).grade}</span>
          <span className="sm dm">{isNational(level) ? "National grade scale" : "Rough guide. The board's thresholds change each session."}</span>
        </div>
      )}
      <b className="sm">Where did you lose marks?</b>
      {mistakes.map((x, i) => (
        <div key={i} className="row" style={{ minHeight: 38 }}>
          <span className="tag" style={{ color: "var(--orange)" }}>−{x.marks}</span><b className="sm" style={{ flex: 1 }}>{x.topic}{x.note ? <span className="dm"> · {x.note}</span> : null}</b>
          <button type="button" className="copy" onClick={() => setMistakes(mistakes.filter((_, j) => j !== i))}>Remove</button>
        </div>
      ))}
      <div className="fx" style={{ gap: 8 }}>
        <input className="in" list="ss-topics" aria-label="Topic" placeholder="Topic" maxLength={80} style={{ flex: "2 1 160px" }} value={m.topic} onChange={(e) => setM({ ...m, topic: e.target.value })} />
        <datalist id="ss-topics">{topicOptions.map((t) => <option key={t} value={t} />)}</datalist>
        <input className="in" aria-label="Marks lost" type="number" min={0} max={100} style={{ width: 80 }} value={m.marks} onChange={(e) => setM({ ...m, marks: e.target.value })} />
        <input className="in" aria-label="Why" placeholder="Why? (misread, forgot formula…)" maxLength={300} style={{ flex: "3 1 200px" }} value={m.note} onChange={(e) => setM({ ...m, note: e.target.value })} />
        <button type="button" className="btn" disabled={!m.topic.trim() || mistakes.length >= 40} onClick={() => (setMistakes([...mistakes, { topic: m.topic.trim(), marks: Number(m.marks) || 1, note: m.note.trim() }]), setM({ topic: "", marks: "1", note: "" }))}>Add</button>
      </div>
      <div className="fx"><button className="btn pri" disabled={busy}>{busy ? "Saving…" : "Save attempt"}</button></div>
    </form>
  );
}

function Notes({ subject, docs, notes, open, setOpen, onChanged, onError }: { subject: Subj; docs: Doc[]; notes: Note[]; open: string | null; setOpen: (id: string | null) => void; onChanged: () => void; onError: (e: string) => void }) {
  const [confirm, confirmUi] = useConfirm();
  const noteField = useRef<HTMLTextAreaElement>(null);
  const current = notes.find((n) => n.id === open) ?? null;
  const [draft, setDraft] = useState<{ id: string; title: string; content: string; topic: string; paper_id: string } | null>(null);
  const d = draft && draft.id === current?.id ? draft : current ? { id: current.id, title: current.title, content: current.content, topic: current.topic ?? "", paper_id: current.paper_id ?? "" } : null;
  const dirty = !!(d && current && (d.title !== current.title || d.content !== current.content || d.topic !== (current.topic ?? "") || d.paper_id !== (current.paper_id ?? "")));

  const [scanning, setScanning] = useState(false);
  const [scanNote, setScanNote] = useState<string | null>(null);
  const [scanExtras, setScanExtras] = useState<{ points: string[]; cards: { front: string; back: string }[]; topic: string | null } | null>(null);
  const [savingCards, setSavingCards] = useState(false);
  const camInput = useRef<HTMLInputElement>(null);

  const scanNotebook = async (files: File[]) => {
    if (!files.length) return;
    setScanning(true);
    setScanNote(null);
    setScanExtras(null);
    try {
      const small = await Promise.all(files.slice(0, 6).map(shrinkImage));
      small.forEach((f) => checkSize(f, "That photo"));
      if (batchBySize(small, 6).length > 1) throw new Error("Those photos are too big to send together. Try fewer pages at a time.");
      const fd = new FormData();
      small.forEach((f) => fd.append("file", f));
      fd.append("subjectId", subject.id);
      fd.append("subjectName", subject.name);
      const scanned = await api<{ title: string; topic?: string | null; content: string; key_points?: string[]; key_terms?: { term: string; meaning: string }[]; cards?: { front: string; back: string }[]; self_check?: string[]; unclear?: string[]; disclaimer: string }>("/api/notes/scan", { method: "POST", body: fd });
      const created = await api<{ note: Note }>("/api/notes", {
        body: { title: scanned.title, content: scanned.content, topic: scanned.topic || null, subject_id: subject.id, summary: scanned.key_points?.length ? { key_points: scanned.key_points, key_terms: scanned.key_terms ?? [], cards: scanned.cards ?? [], self_check: scanned.self_check ?? [] } : undefined },
      });
      onChanged();
      setOpen(created.note.id);
      setScanNote(scanned.unclear?.length ? `Check unclear lines: ${scanned.unclear.join(" · ")} · ${scanned.disclaimer}` : scanned.disclaimer);
      if (scanned.key_points?.length || scanned.cards?.length) {
        setScanExtras({ points: scanned.key_points ?? [], cards: scanned.cards ?? [], topic: scanned.topic ?? null });
      }
      toast.success("Notebook pages turned into clean notes + starter cards.");
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setScanning(false);
      if (camInput.current) camInput.current.value = "";
    }
  };

  const saveScannedCards = async () => {
    if (!scanExtras?.cards.length || !d) return;
    setSavingCards(true);
    try {
      await api("/api/flashcards", {
        body: { cards: scanExtras.cards.map((c) => ({ ...c, note_id: d.id, subject_id: subject.id, topic: scanExtras.topic || d.topic || null, source: "ai" })) },
      });
      toast.success(`${scanExtras.cards.length} flashcards saved (0 extra AI calls).`);
      setScanExtras((x) => (x ? { ...x, cards: [] } : null));
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setSavingCards(false);
    }
  };

  const create = async (parent: string | null) => {
    try {
      const r = await api<{ note: Note }>("/api/notes", { body: { title: parent ? "New sub-page" : "Untitled page", content: "", subject_id: subject.id, parent_id: parent } });
      onChanged();
      setOpen(r.note.id);
    } catch (e) {
      onError((e as Error).message);
    }
  };
  const save = async () => {
    if (!d) return;
    try {
      await api(`/api/notes/${d.id}`, { method: "PATCH", body: { title: d.title.trim() || "Untitled page", content: d.content, topic: d.topic.trim() || null, paper_id: d.paper_id || null } });
      onChanged();
      toast("Saved.");
    } catch (e) {
      onError((e as Error).message);
    }
  };
  const startReview = async () => {
    if (!d) return;
    try {
      await api(`/api/notes/${d.id}`, { method: "PATCH", body: { review: "good" } });
      onChanged();
      toast("Added to revision. Pal will bring it back tomorrow.");
    } catch (e) {
      onError((e as Error).message);
    }
  };
  const del = async () => {
    if (!current || !(await confirm({ title: `Delete "${current.title}"?`, detail: "Sub-pages move up a level.", action: "Delete" }))) return;
    try {
      await api(`/api/notes/${current.id}`, { method: "DELETE" });
      setOpen(null);
      onChanged();
    } catch (e) {
      onError((e as Error).message);
    }
  };
  const ids = new Set(notes.map((n) => n.id));
  const tree = (parent: string | null, depth: number): React.ReactNode[] =>
    notes.filter((n) => (parent ? n.parent_id === parent : !n.parent_id || !ids.has(n.parent_id))).sort((a, b) => a.title.localeCompare(b.title)).flatMap((n) => [
      <button key={n.id} type="button" aria-current={open === n.id} style={{ paddingLeft: 10 + depth * 16 }} onClick={() => setOpen(n.id)}>
        <span aria-hidden>{notes.some((c) => c.parent_id === n.id) ? "▾" : "·"}</span>
        <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{n.title}</span>
        {isDue(n) && <span className="dot" style={{ background: "var(--orange)" }} title="Due for review" />}
      </button>,
      ...(depth < 4 ? tree(n.id, depth + 1) : []),
    ]);
  return (
    <div className="ss-notes">
      {confirmUi}
      <input ref={camInput} type="file" accept="image/*" multiple style={{ display: "none" }} onChange={(e) => void scanNotebook([...(e.target.files ?? [])])} />
      <aside className="t" style={{ gap: 8 }}>
        <div className="fx sp">
          <b className="sm">Pages</b>
          <span className="fx" style={{ gap: 6 }}>
            <button type="button" className="copy" disabled={scanning} onClick={() => camInput.current?.click()}>{scanning ? "Reading…" : "Scan page"}</button>
            <button type="button" className="copy" onClick={() => create(null)}>+ New</button>
          </span>
        </div>
        <nav className="ss-tree" aria-label="Notes">{notes.length ? tree(null, 0) : <p className="sm dm">No notes yet. Snap a handwritten notebook page or make a page per topic.</p>}</nav>
      </aside>
      <section className="t ss-editor">
        {d ? (
          <>
            <input className="ss-title" aria-label="Title" maxLength={120} value={d.title} onChange={(e) => setDraft({ ...d, title: e.target.value })} />
            {scanNote && <span className="sm dm" role="status">{scanNote}</span>}
            {scanExtras && (scanExtras.points.length > 0 || scanExtras.cards.length > 0) && (
              <div className="row" style={{ flexDirection: "column", alignItems: "flex-start", gap: 8, padding: 12 }}>
                <span className="tag">From this scan · 1 AI call</span>
                {scanExtras.points.length > 0 && (
                  <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
                    {scanExtras.points.map((pt, idx) => <li key={idx}>{pt}</li>)}
                  </ul>
                )}
                {scanExtras.cards.length > 0 && (
                  <button type="button" className="btn pri" style={{ minHeight: 38 }} disabled={savingCards} onClick={() => void saveScannedCards()}>
                    {savingCards ? "Saving…" : `Save ${scanExtras.cards.length} starter flashcards (no extra AI)`}
                  </button>
                )}
              </div>
            )}
            <div className="ss-form">
              <label>Topic<input className="in" list="ss-note-topics" maxLength={80} placeholder="e.g. Moments" value={d.topic} onChange={(e) => setDraft({ ...d, topic: e.target.value })} /></label>
              <datalist id="ss-note-topics">{subject.topics.map((t) => <option key={t.id} value={t.title} />)}</datalist>
              <div className="ss-field">Linked paper
                <Select label="Linked paper" value={d.paper_id} onChange={(v) => setDraft({ ...d, paper_id: v })} options={[{ value: "", label: "None" }, ...docs.map((p) => ({ value: p.id, label: p.title }))]} />
              </div>
            </div>
            <SelectBar field={noteField} value={d.content} onChange={(content) => setDraft({ ...d, content })} subjectId={subject.id} noteId={d.id} />
            <textarea ref={noteField} className="in" aria-label="Note" maxLength={20000} placeholder={"Write it how you'd explain it to a friend.\n\nTip: end with 2–3 questions. Revise mode shows the title first so you can test yourself."} value={d.content} onChange={(e) => setDraft({ ...d, content: e.target.value })} />
            <div className="fx sp">
              <div className="fx">
                <MicButton label="Speak note" onText={(t) => setDraft({ ...d, content: d.content ? `${d.content.trimEnd()}\n${t}` : t })} />
                <button type="button" className="btn pri" disabled={!dirty} onClick={save}>{dirty ? "Save" : "Saved"}</button>
                <ReadAloud text={`${d.title}. ${d.content}`} />
                <button type="button" className="btn" disabled={scanning} onClick={() => camInput.current?.click()}>{scanning ? "Scanning…" : "Scan notebook"}</button>
                <button type="button" className="btn" onClick={() => create(d.id)}>Add sub-page</button>
                {current && current.review_box === 0 && <button type="button" className="btn" onClick={startReview}>Add to revision</button>}
                {current && current.review_box > 0 && <span className="tag">Box {current.review_box} · next {current.next_review}</span>}
              </div>
              <button type="button" className="copy" onClick={del}>Delete</button>
            </div>
          </>
        ) : (
          <div className="ss-empty st" style={{ margin: "auto" }}>
            <Pal state="idle" size={64} />
            <p className="dm">Pick a page on the left, snap a handwritten notebook page, or start a new one.</p>
            <div className="fx">
              <button type="button" className="btn pri" disabled={scanning} onClick={() => camInput.current?.click()}>{scanning ? "Reading pages…" : "Scan notebook pages"}</button>
              <button type="button" className="btn" onClick={() => create(null)}>New blank page</button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

const RAG = { not_started: ["Not yet", "var(--dim)"], in_progress: ["Shaky", "var(--orange)"], covered: ["Solid", "var(--mint)"] } as const;
const NEXT = { not_started: "in_progress", in_progress: "covered", covered: "not_started" } as const;

function Topics({ subject, docs, notes, lost, onOpenNote, onChanged, onError }: { subject: Subj; docs: Doc[]; notes: Note[]; lost: [string, number][]; onOpenNote: (id: string) => void; onChanged: () => void; onError: (e: string) => void }) {
  const [add, setAdd] = useState("");
  const names = [...new Set([...subject.topics.map((t) => t.title), ...lost.map(([t]) => t)])];
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const titles = add.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 30);
    if (!titles.length) return;
    try {
      await api("/api/topics", { body: { subject_id: subject.id, titles } });
      setAdd("");
      onChanged();
    } catch (err) {
      onError((err as Error).message);
    }
  };
  const cycle = async (t: Topic) => {
    try {
      await api(`/api/topics/${t.id}`, { method: "PATCH", body: { status: NEXT[t.status] } });
      onChanged();
    } catch (err) {
      onError((err as Error).message);
    }
  };
  const max = lost[0]?.[1] ?? 1;
  const eq = (a: string | null, b: string) => (a ?? "").toLowerCase() === b.toLowerCase();
  return (
    <div className="st" style={{ gap: 12 }}>
      <form className="fx" onSubmit={save}>
        <input className="in" style={{ flex: 1 }} maxLength={600} placeholder="Add syllabus topics, comma separated" value={add} onChange={(e) => setAdd(e.target.value)} />
        <button className="btn pri" disabled={!add.trim()}>Add topics</button>
      </form>
      {!names.length && <section className="t"><Empty mood="thinking" small text="Add your syllabus topics. Papers, notes and lost marks all link back here." /></section>}
      <div className="ss-grid">
        {names.map((name) => {
          const t = subject.topics.find((x) => eq(x.title, name));
          const tn = notes.filter((n) => eq(n.topic, name));
          const tp = docs.filter((d) => d.topics.some((x) => eq(x, name)));
          const l = lost.find(([x]) => eq(x, name))?.[1] ?? 0;
          return (
            <div key={name} className="ss-topic">
              <div className="st" style={{ gap: 8, minWidth: 0 }}>
                <b>{name}</b>
                <span className="sm dm">{tn.length} notes · {tp.length} papers{l ? ` · −${l} marks` : ""}</span>
                {l > 0 && <div className="ss-heat"><i style={{ width: `${(100 * l) / max}%` }} /></div>}
                <div className="ss-attempts">{tn.map((n) => <button key={n.id} type="button" className="ss-att" style={{ border: 0, cursor: "pointer", color: "var(--tx)" }} onClick={() => onOpenNote(n.id)}>{n.title}</button>)}</div>
              </div>
              {t ? <button type="button" className="tag" style={{ border: 0, cursor: "pointer", color: RAG[t.status][1], alignSelf: "start" }} onClick={() => cycle(t)} title="Tap to change">{RAG[t.status][0]}</button> : <span className="tag dm" style={{ alignSelf: "start" }}>from mistakes</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Revise({ due, notes, redo, unsat, lost, onLog, onChanged, onError }: { due: Note[]; notes: Note[]; redo: Doc[]; unsat: Doc[]; lost: [string, number][]; onLog: (d: Doc) => void; onChanged: () => void; onError: (e: string) => void }) {
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(false);
  const card = due[i % Math.max(1, due.length)];
  const fresh = notes.filter((n) => n.review_box === 0).length;
  const grade = async (r: "again" | "good" | "easy") => {
    if (!card) return;
    try {
      await api(`/api/notes/${card.id}`, { method: "PATCH", body: { review: r } });
      setShown(false);
      setI(i + 1);
      onChanged();
    } catch (e) {
      onError((e as Error).message);
    }
  };
  return (
    <div className="g">
      <section className="t c7">
        <div className="fx sp"><h2>Recall your notes</h2><span className="tag">{due.length} due</span></div>
        {card ? (
          <>
            <p className="dm sm">Read the title. Say or scribble what you remember. Then reveal the note and be honest.</p>
            <div className="ss-flash"><b style={{ fontSize: 20 }}>{card.title}</b>{card.topic && <span className="sm dm"> · {card.topic}</span>}{shown && <div style={{ marginTop: 12 }}>{card.content || <span className="dm">This page is empty.</span>}</div>}</div>
            {shown ? (
              <div className="fx">
                <button type="button" className="btn" onClick={() => grade("again")}>Forgot · tomorrow</button>
                <button type="button" className="btn pri" onClick={() => grade("good")}>Got it</button>
                <button type="button" className="btn" onClick={() => grade("easy")}>Easy · skip ahead</button>
              </div>
            ) : <button type="button" className="btn pri" onClick={() => setShown(true)}>Reveal</button>}
          </>
        ) : (
          <div className="ss-empty st"><Pal state="proud" size={64} /><b>Nothing due right now.</b><p className="dm sm">{fresh ? `${fresh} notes aren't in revision yet. Open one and press "Add to revision".` : "Write notes and add them to revision. Pal brings each back after 1, 3, 7, 14 and 30 days."}</p></div>
        )}
      </section>
      <section className="t c5">
        <h2>Papers to (re)do</h2>
        {[...redo.map((d) => [d, "Under 60% last time: redo it"] as const), ...unsat.slice(0, 4).map((d) => [d, "Not sat yet"] as const)].slice(0, 6).map(([d, why]) => (
          <div key={d.id + why} className="ss-due"><span className={`ss-kind ${d.kind}`}>{DOC_KINDS.find((k) => k.id === d.kind)?.short}</span><span className="st" style={{ flex: 1, gap: 0 }}><b className="sm">{d.title}</b><span className="sm dm">{why}</span></span><button type="button" className="btn" onClick={() => onLog(d)}>Log</button></div>
        ))}
        {!redo.length && !unsat.length && <p className="dm sm">You&apos;ve sat every paper you stored. Add more.</p>}
        {lost.length > 0 && (
          <>
            <h2 style={{ marginTop: 8 }}>Drill these topics</h2>
            <div className="fx">{lost.slice(0, 5).map(([t, m]) => <Link key={t} className="tag" href="/learn#test" style={{ color: "var(--orange)", textDecoration: "none" }}>{t} −{m}</Link>)}</div>
            <p className="sm dm">Tap one to make a quiz on it in Study.</p>
          </>
        )}
      </section>
    </div>
  );
}
