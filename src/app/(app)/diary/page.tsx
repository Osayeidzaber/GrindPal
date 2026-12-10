"use client";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/client";
import { ErrorNote, PageHead } from "@/components/gp/ui";

type DraftTask = { title: string; subject_id: string | null; subject: string | null; type: string; due_date: string | null; planned_for: string | null; est_minutes: number; status: string; source: string; reason: string };
type DraftExam = { title: string; subject_id: string | null; subject: string | null; exam_date: string; reason: string };
type Result = { diaryEntryId: string; tasks: DraftTask[]; exams: DraftExam[]; report: { summary: string; notUnderstood: string[] }; disclaimer: string };

export default function Diary() {
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState<"" | "read" | "save">("");
  const [err, setErr] = useState<string | null>(null);
  const [res, setRes] = useState<Result | null>(null);
  const [keep, setKeep] = useState<boolean[]>([]);
  const [saved, setSaved] = useState(0);

  const read = async () => {
    setErr(null);
    setBusy("read");
    try {
      let uploadId: string | undefined;
      if (photo) {
        const form = new FormData();
        form.set("file", photo);
        form.set("kind", "diary");
        uploadId = (await api<{ upload: { id: string } }>("/api/uploads", { body: form })).upload.id;
      }
      const r = await api<Result>("/api/diary", { body: { content: text, uploadId } });
      setRes(r);
      setKeep([...r.tasks, ...r.exams].map(() => true));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy("");
    }
  };

  const edit = (i: number, date: string) => {
    if (!res) return;
    const n = res.tasks.length;
    setRes({
      ...res,
      tasks: res.tasks.map((t, j) => (j === i ? { ...t, due_date: date } : t)),
      exams: res.exams.map((e, j) => (j + n === i ? { ...e, exam_date: date } : e)),
    });
  };

  const save = async () => {
    if (!res) return;
    setBusy("save");
    setErr(null);
    const n = res.tasks.length;
    const tasks = res.tasks.filter((_, i) => keep[i]);
    const exams = res.exams.filter((_, i) => keep[i + n]);
    try {
      await api("/api/tasks", { body: { diaryEntryId: res.diaryEntryId, tasks, exams } });
      setSaved(tasks.length + exams.length);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy("");
    }
  };

  if (saved)
    return (
      <div className="gp-tile gp-stack" style={{ alignItems: "flex-start", gap: 16, padding: 40 }}>
        <Image src="/pal/done.svg" alt="" width={96} height={96} />
        <h1 style={{ fontSize: 36 }}>Added {saved} to your plan.</h1>
        <p className="gp-dim">Due dates come from your timetable. You can change any of them later.</p>
        <Link href="/dashboard" className="gp-btn gp-primary">See tonight&apos;s plan</Link>
      </div>
    );

  const rows = res ? [...res.tasks.map((t) => ({ title: t.title, subject: t.subject, date: t.due_date ?? "", reason: t.reason, exam: false })), ...res.exams.map((e) => ({ title: e.title, subject: e.subject, date: e.exam_date, reason: e.reason, exam: true }))] : [];

  return (
    <>
      <PageHead title={res ? "Check what we found" : "Today's diary"} sub={res ? "Nothing is added until you confirm." : "Snap your school diary, type what was set, or both."} />
      <ErrorNote>{err}</ErrorNote>
      {!res ? (
        <div className="gp-grid">
          <label className="gp-tile gp-stack" style={{ gridColumn: "span 5", gap: 14, position: "relative", cursor: "pointer", alignItems: "center", justifyContent: "center", textAlign: "center", minHeight: 260, borderStyle: "dashed" }}>
            <svg aria-hidden width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--mint)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
              <circle cx="12" cy="13" r="4" />
            </svg>
            <b style={{ fontSize: 18 }}>{photo ? photo.name : "Add a photo of your diary"}</b>
            <span className="gp-dim" style={{ fontSize: 14 }}>JPG, PNG or WEBP, up to 5 MB. Deleted after reading.</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" style={{ position: "absolute", opacity: 0, width: 1, height: 1 }} onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
          </label>
          <div className="gp-tile gp-stack" style={{ gridColumn: "span 7", gap: 14 }}>
            <label className="gp-label">
              Or type it
              <textarea className="gp-input" value={text} onChange={(e) => setText(e.target.value)} placeholder={"Physics: worksheet Q1-10\nEnglish: read ch. 4 by Wednesday\nPhysics test on Thursday"} maxLength={5000} />
            </label>
            <button type="button" className="gp-btn gp-primary" style={{ alignSelf: "flex-start" }} disabled={busy !== "" || (!photo && !text.trim())} onClick={read}>
              {busy === "read" ? "Reading your diary…" : "Read my diary"}
            </button>
          </div>
        </div>
      ) : (
        <div className="gp-tile gp-stack" style={{ gap: 12 }}>
          <p style={{ fontWeight: 600 }}>{res.report.summary}</p>
          {res.report.notUnderstood.length > 0 && (
            <div className="gp-row" style={{ background: "oklch(0.3 0.06 65)", flexDirection: "column", alignItems: "flex-start", gap: 4 }}>
              <b>Couldn&apos;t understand:</b>
              {res.report.notUnderstood.map((l) => (
                <span key={l} style={{ fontSize: 14 }}>&ldquo;{l}&rdquo;</span>
              ))}
            </div>
          )}
          {rows.length === 0 && <p className="gp-dim">No homework or tests found. Try adding more detail.</p>}
          {rows.map((r, i) => (
            <div key={i} className="gp-row" style={{ flexWrap: "wrap", alignItems: "flex-start", paddingTop: 14, paddingBottom: 14 }}>
              <input type="checkbox" className="gp-check" checked={keep[i] ?? false} onChange={(e) => setKeep(keep.map((k, j) => (j === i ? e.target.checked : k)))} aria-label={`Add ${r.title}`} />
              <span style={{ flex: "1 1 280px", display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
                <span style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  <b>{r.title}</b>
                  {r.subject && <span className="gp-tag">{r.subject}</span>}
                  {r.exam && <span className="gp-tag" style={{ background: "var(--pink)", color: "var(--ink)" }}>Exam</span>}
                </span>
                <span className="gp-dim" style={{ fontSize: 13 }}>{r.reason}</span>
              </span>
              <label className="gp-label">
                {r.exam ? "Exam date" : "Due"}
                <input type="date" className="gp-input" value={r.date} onChange={(e) => edit(i, e.target.value)} />
              </label>
            </div>
          ))}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", paddingTop: 6 }}>
            <span className="gp-note">{res.disclaimer}</span>
            <div style={{ display: "flex", gap: 10 }}>
              <button type="button" className="gp-btn" onClick={() => setRes(null)}>Start over</button>
              <button type="button" className="gp-btn gp-primary" disabled={busy !== "" || !keep.some(Boolean)} onClick={save}>
                {busy === "save" ? "Adding…" : `Add ${keep.filter(Boolean).length} to my plan`}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
