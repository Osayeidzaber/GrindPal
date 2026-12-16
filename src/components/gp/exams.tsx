"use client";
import { useConfirm } from "@/components/gp/confirm";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, useApi } from "@/lib/client";
import { Dot, ErrorNote } from "./ui";
import { WhyThis } from "@/components/gp/why-this";
import { Select } from "./select";

type Exams = { exams: { id: string; title: string; exam_date: string; subject_id: string | null; daysLeft: number; readiness: { score: number; label: string; weakest: string | null; steps: string[] } | null }[] };
type Subj = { id: string; name: string; color: string };

/** Planner → Exams: add a test by hand (not only via diary scan), see all upcoming ones, delete. */
export function ExamsSection({ subjects }: { subjects: Subj[] }) {
  const [confirm, confirmUi] = useConfirm();
  const { data, error, reload, setData } = useApi<Exams>("/api/exams");
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ title: "", subject_id: "", exam_date: "" });
  const [err, setErr] = useState<string | null>(null);

  const subjName = subjects.find((s) => s.id === f.subject_id)?.name;
  const autoTitle = subjName ? `${subjName} test` : "";
  const [today, setToday] = useState("");
  useEffect(() => { const t = setTimeout(() => setToday(new Date().toLocaleDateString("en-CA")), 0); return () => clearTimeout(t); }, []);
  const plus = (n: number) => { if (!today) return ""; const d = new Date(`${today}T12:00:00`); d.setDate(d.getDate() + n); return d.toLocaleDateString("en-CA"); };
  const quick = today ? [{ label: "Tomorrow", date: plus(1) }, { label: "In 3 days", date: plus(3) }, { label: "Next week", date: plus(7) }, { label: "In 2 weeks", date: plus(14) }, { label: "In a month", date: plus(30) }] : [];
  const days = f.exam_date && today ? Math.round((new Date(`${f.exam_date}T12:00:00`).getTime() - new Date(`${today}T12:00:00`).getTime()) / 864e5) : null;
  const add = async () => {
    setErr(null);
    try {
      await api("/api/exams", { body: { title: f.title.trim() || autoTitle, exam_date: f.exam_date, subject_id: f.subject_id || null } });
      setF({ title: "", subject_id: "", exam_date: "" });
      setOpen(false);
      reload();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const remove = async (id: string, title: string) => {
    if (!data || !(await confirm({ title: `Delete "${title}"?`, detail: "Its countdown and exam plan go with it. This can't be undone.", action: "Delete exam" }))) return;
    const before = data;
    setData({ exams: data.exams.filter((e) => e.id !== id) });
    try {
      await api(`/api/exams/${id}`, { method: "DELETE" });
    } catch (e) {
      setData(before);
      setErr((e as Error).message);
    }
  };

  const [edit, setEdit] = useState<{ id: string; title: string; exam_date: string; subject_id: string } | null>(null);
  const saveEdit = async () => {
    if (!edit) return;
    setErr(null);
    try {
      await api(`/api/exams/${edit.id}`, { method: "PATCH", body: { title: edit.title, exam_date: edit.exam_date, subject_id: edit.subject_id || null } });
      setEdit(null);
      reload();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const list = (data?.exams ?? []).filter((e) => e.daysLeft >= 0);
  const subj = (id: string | null) => subjects.find((s) => s.id === id);
  return (
    <section className="gp-stack" aria-label="Exams">
      <div className="gp-sec">
        <h2>Tests and exams</h2>
        {list.length > 0 && <button type="button" className="gp-btn gp-primary" aria-expanded={open} onClick={() => setOpen(!open)}>Add exam</button>}
      </div>
      <ErrorNote>{error || err}</ErrorNote>
      {(open || (data && list.length === 0)) && (
        <form className="t ex-add" onSubmit={(e) => (e.preventDefault(), add())}>
          <div className="st" style={{ gap: 8 }}>
            <span className="lb">1. Which subject?</span>
            <div className="fx" style={{ gap: 8, flexWrap: "wrap" }} role="radiogroup" aria-label="Subject">
              {subjects.map((s) => (
                <button key={s.id} type="button" role="radio" aria-checked={f.subject_id === s.id} className={`chip${f.subject_id === s.id ? " on" : ""}`} onClick={() => setF({ ...f, subject_id: f.subject_id === s.id ? "" : s.id })}>
                  <Dot color={s.color} />{s.name}
                </button>
              ))}
              {!subjects.length && <Link href="/subjects" className="sm">Add your subjects first</Link>}
            </div>
          </div>
          <div className="st" style={{ gap: 8 }}>
            <span className="lb">2. When is it?</span>
            <div className="fx" style={{ gap: 8, flexWrap: "wrap" }}>
              {quick.map((q) => (
                <button key={q.label} type="button" className={`chip${f.exam_date === q.date ? " on" : ""}`} onClick={() => setF({ ...f, exam_date: q.date })}>{q.label}</button>
              ))}
              <input className="gp-input" type="date" aria-label="Exam date" required min={today} value={f.exam_date} onChange={(e) => setF({ ...f, exam_date: e.target.value })} style={{ width: "auto", minHeight: 40 }} />
            </div>
          </div>
          <label className="st" style={{ gap: 8 }}>
            <span className="lb">3. What&apos;s it called? <span className="dm" style={{ textTransform: "none", letterSpacing: 0 }}>(optional)</span></span>
            <input className="gp-input" maxLength={200} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder={autoTitle || "e.g. Chemistry mid-term"} />
          </label>
          <div className="fx sp" style={{ gap: 12, flexWrap: "wrap" }}>
            <span className="sm dm">{days !== null ? `${days === 0 ? "Today" : `${days} day${days === 1 ? "" : "s"} away`}. Pal plans revision from your weakest topics, no AI.` : "Pick a subject and a date. Pal builds the revision plan."}</span>
            <div className="fx" style={{ gap: 8 }}>
              {list.length > 0 && <button type="button" className="gp-btn" onClick={() => setOpen(false)}>Cancel</button>}
              <button className="gp-btn gp-primary" disabled={!f.exam_date || (!f.title.trim() && !autoTitle)}>Save exam</button>
            </div>
          </div>
        </form>
      )}
      {list.length === 0 ? (
        null
      ) : (
        <div className="gp-list">
          {list.map((e) => edit?.id === e.id ? (
            <form key={e.id} style={{ flexWrap: "wrap", alignItems: "flex-end" }} onSubmit={(ev) => (ev.preventDefault(), saveEdit())}>
              <input className="gp-input" aria-label="Exam name" required maxLength={200} style={{ flex: "1 1 180px", minHeight: 44 }} value={edit.title} onChange={(ev) => setEdit({ ...edit, title: ev.target.value })} />
              <div style={{ minWidth: 150 }}><Select label="Subject" placeholder="Subject" value={edit.subject_id} onChange={(subject_id) => setEdit({ ...edit, subject_id })} options={subjects.map((s) => ({ value: s.id, label: s.name }))} /></div>
              <input className="gp-input" type="date" aria-label="Exam date" required style={{ minHeight: 44, width: "auto" }} value={edit.exam_date} onChange={(ev) => setEdit({ ...edit, exam_date: ev.target.value })} />
              <button className="gp-btn gp-primary">Save</button>
              <button type="button" className="gp-btn" onClick={() => setEdit(null)}>Cancel</button>
            </form>
          ) : (
            <div key={e.id}>
              <Dot color={subj(e.subject_id)?.color} />
              <div style={{ flex: 1, minWidth: 0 }}>
              <Link href={`/exam/${e.id}`} transitionTypes={["gp-fwd"]} style={{ display: "block", viewTransitionName: `exam-${e.id}` }}>
                <b>{e.title}</b>
                <span className="gp-sub" style={{ display: "block" }}>
                  {e.daysLeft === 0 ? "Today" : `In ${e.daysLeft} day${e.daysLeft === 1 ? "" : "s"}`} · revision plan
                </span>
              </Link>
              {e.readiness && (
                <span className="gp-sub" style={{ display: "block" }}>
                  {e.readiness.score}% ready ({e.readiness.label}){e.readiness.weakest ? `, start with ${e.readiness.weakest}` : ""}{" "}
                  <WhyThis method="rules" steps={e.readiness.steps} limits="Only counts what you have marked as read and the quizzes and past papers you have done in GrindPal." />
                </span>
              )}
              </div>
              <button type="button" className="gp-btn" aria-label={`Edit ${e.title}`} onClick={() => setEdit({ id: e.id, title: e.title, exam_date: e.exam_date, subject_id: e.subject_id ?? "" })}>Edit</button>
              <button type="button" className="gp-btn" aria-label={`Delete ${e.title}`} onClick={() => remove(e.id, e.title)}>Delete</button>
            </div>
          ))}
        </div>
      )}
      {confirmUi}
    </section>
  );
}
