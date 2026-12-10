"use client";
import Link from "next/link";
import { Pal } from "@/components/gp/pal";
import { useState } from "react";
import { api } from "@/lib/client";
import { ErrorNote, PageHead } from "@/components/gp/ui";
import LatticeLoader from "@/components/rb/LatticeLoader";
import SpringCheck from "@/components/rb/SpringCheck";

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
      <div className="gp-stack" style={{ maxWidth: 560, width: "100%", margin: "24px auto 0", alignItems: "center", textAlign: "center", gap: 16 }}>
        <Pal state="celebrate" size={88} />
        <h1>Added {saved} to your plan</h1>
        <p className="gp-dim">Due dates come from your timetable. You can change any of them later.</p>
        <Link href="/dashboard" className="gp-btn gp-primary" style={{ minHeight: 54, width: "100%", maxWidth: 360 }}>See tonight&apos;s plan</Link>
      </div>
    );

  const rows = res ? [...res.tasks.map((t) => ({ title: t.title, subject: t.subject, date: t.due_date ?? "", reason: t.reason, exam: false })), ...res.exams.map((e) => ({ title: e.title, subject: e.subject, date: e.exam_date, reason: e.reason, exam: true }))] : [];
  const count = keep.filter(Boolean).length;

  return (
    <div className="gp-stack" style={{ maxWidth: 640, width: "100%", margin: "0 auto", gap: 20 }}>
      <PageHead title={res ? "Check what we found" : "Today's diary"} sub={res ? "Untick anything wrong and fix dates. Nothing is added until you confirm." : "Snap your school diary, type what was set, or both."} />
      <ErrorNote>{err}</ErrorNote>
      {!res ? (
        <>
          <label className="gp-list" style={{ cursor: "pointer", position: "relative" }}>
            <div style={{ minHeight: 76 }}>
              <span style={{ width: 44, height: 44, borderRadius: 12, background: "oklch(0.88 0.08 180 / .14)", display: "grid", placeItems: "center", flex: "none" }}>
                <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--mint)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
              </span>
              <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
                <b style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{photo ? photo.name : "Take a photo of your diary"}</b>
                <span className="gp-sub">{photo ? "Tap to change" : "Deleted right after reading"}</span>
              </span>
            </div>
            <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" style={{ position: "absolute", opacity: 0, width: 1, height: 1 }} onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
          </label>
          <label className="gp-label">
            Or type it
            <textarea className="gp-input" value={text} onChange={(e) => setText(e.target.value)} placeholder={"Physics: worksheet Q1-10\nEnglish: read ch. 4 by Wednesday\nPhysics test on Thursday"} maxLength={5000} />
          </label>
          {busy === "read" ? (
            <div className="gp-tile" role="status" aria-live="polite" style={{ display: "grid", placeItems: "center", minHeight: 120, padding: 20 }}>
              <LatticeLoader label="Reading your diary…" pattern="ripple" color="var(--mint)" glow showTimer />
            </div>
          ) : (
            <button type="button" className="gp-btn gp-primary" style={{ minHeight: 54 }} disabled={busy !== "" || (!photo && !text.trim())} onClick={read}>
              Read my diary
            </button>
          )}
        </>
      ) : (
        <>
          <p style={{ fontWeight: 600 }}>{res.report.summary}</p>
          {res.report.notUnderstood.length > 0 && (
            <div className="gp-list">
              <div style={{ flexDirection: "column", alignItems: "flex-start", gap: 4 }}>
                <b style={{ color: "var(--orange)" }}>We couldn&apos;t read these</b>
                {res.report.notUnderstood.map((l) => (
                  <span key={l} className="gp-sub">&ldquo;{l}&rdquo;</span>
                ))}
              </div>
            </div>
          )}
          {rows.length === 0 ? (
            <p className="gp-dim">No homework or tests found. Try adding more detail.</p>
          ) : (
            <div className="gp-list">
              {rows.map((r, i) => (
                <div key={i} style={{ flexDirection: "column", alignItems: "stretch", gap: 8, paddingTop: 14, paddingBottom: 14, opacity: keep[i] ? 1 : 0.5, transition: "opacity .2s" }}>
                  <SpringCheck
                    className="w-full"
                    checked={keep[i] ?? false}
                    onChange={(checked) => setKeep(keep.map((k, j) => (j === i ? checked : k)))}
                    strike="none"
                    doneOpacity={1}
                    ariaLabel={`Add ${r.title}`}
                    label={
                      <span style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                        <b>{r.title}</b>
                        <span className="gp-sub">{[r.exam ? "Exam" : null, r.subject, r.reason].filter(Boolean).join(" · ")}</span>
                      </span>
                    }
                  />
                  <input type="date" className="gp-input" aria-label={r.exam ? "Exam date" : "Due date"} style={{ minHeight: 40, alignSelf: "flex-start", marginLeft: 34 }} value={r.date} onChange={(e) => edit(i, e.target.value)} />
                </div>
              ))}
            </div>
          )}
          <span className="gp-note">{res.disclaimer}</span>
          <button type="button" className="gp-btn gp-primary" style={{ minHeight: 54 }} disabled={busy !== "" || !count} onClick={save}>
            {busy === "save" ? "Adding…" : `Add ${count} to my plan`}
          </button>
          <button type="button" className="gp-btn" onClick={() => setRes(null)}>Start over</button>
        </>
      )}
    </div>
  );
}
