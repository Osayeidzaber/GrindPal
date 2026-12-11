"use client";
import { useConfirm } from "@/components/gp/confirm";
import Link from "next/link";
import { useState } from "react";
import { api, useApi } from "@/lib/client";
import { Dot, ErrorNote } from "./ui";
import { Select } from "./select";

type Exams = { exams: { id: string; title: string; exam_date: string; subject_id: string | null; daysLeft: number }[] };
type Subj = { id: string; name: string; color: string };

/** Planner → Exams: add a test by hand (not only via diary scan), see all upcoming ones, delete. */
export function ExamsSection({ subjects }: { subjects: Subj[] }) {
  const [confirm, confirmUi] = useConfirm();
  const { data, error, reload, setData } = useApi<Exams>("/api/exams");
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ title: "", subject_id: "", exam_date: "" });
  const [err, setErr] = useState<string | null>(null);

  const add = async () => {
    setErr(null);
    try {
      await api("/api/exams", { body: { title: f.title, exam_date: f.exam_date, subject_id: f.subject_id || null } });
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
        <button type="button" className="gp-btn" aria-expanded={open} onClick={() => setOpen(!open)}>Add exam</button>
      </div>
      <ErrorNote>{error || err}</ErrorNote>
      {open && (
        <form className="gp-tile gp-reveal" style={{ display: "flex", gap: 12, alignItems: "flex-end", flexWrap: "wrap" }} onSubmit={(e) => (e.preventDefault(), add())}>
          <label className="gp-label" style={{ flex: "1 1 200px" }}>
            Name
            <input className="gp-input" required maxLength={200} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Chemistry mid-term" />
          </label>
          <div className="gp-label" style={{ minWidth: 180 }}>
            Subject
            <Select label="Subject" placeholder="Choose…" value={f.subject_id} onChange={(subject_id) => setF({ ...f, subject_id })} options={subjects.map((s) => ({ value: s.id, label: s.name }))} />
          </div>
          <label className="gp-label">
            Date
            <input className="gp-input" type="date" required value={f.exam_date} onChange={(e) => setF({ ...f, exam_date: e.target.value })} />
          </label>
          <button className="gp-btn gp-primary">Save exam</button>
        </form>
      )}
      {list.length === 0 ? (
        <p className="gp-dim">No upcoming exams. Add one and GrindPal plans your revision for it.</p>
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
              <Link href={`/exam/${e.id}`} style={{ flex: 1, minWidth: 0 }}>
                <b>{e.title}</b>
                <span className="gp-sub" style={{ display: "block" }}>
                  {e.daysLeft === 0 ? "Today" : `In ${e.daysLeft} day${e.daysLeft === 1 ? "" : "s"}`} · revision plan
                </span>
              </Link>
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
