"use client";
import { batchBySize, checkSize, shrinkImage } from "@/lib/shrink";
import { Pal } from "./pal";
import Link from "next/link";
import { useState } from "react";
import { api, useApi } from "@/lib/client";
import { PhotoBatch } from "./photo-batch";
import { ErrorNote, Skeleton } from "./ui";
import { MicButton } from "./mic";

export type Chapter = { id: string; subject_id: string; parent_id: string | null; title: string; position: number; status: string; percent_read: number; minutesStudied: number; lastStudiedAt: string | null; mastery: number | null; examIds: string[] };
type Draft = { title: string; topics: string[]; unclear?: boolean };
type Scan = { draft: Draft[]; report: { status: string; read: number; notRead: { what: string; why: string }[] }; disclaimer: string };

/**
 * A subject's chapters (from its syllabus): how much is read, minutes studied, mastery. Like Save My Exams' topic list,
 * but built from the student's OWN syllabus: snap it (several photos), paste it, or type chapters. AI reads, student checks.
 */
export function Chapters({ subjectId, subjectName }: { subjectId: string; subjectName: string }) {
  const q = useApi<{ chapters: Chapter[] }>(`/api/chapters?subject=${subjectId}`);
  const [adding, setAdding] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const top = (q.data?.chapters ?? []).filter((c) => !c.parent_id);

  const setRead = async (c: Chapter, pct: number) => {
    if (q.data) q.setData({ chapters: q.data.chapters.map((x) => (x.id === c.id ? { ...x, percent_read: pct } : x)) });
    try { await api(`/api/topics/${c.id}`, { method: "PATCH", body: { percent_read: pct } }); } catch (e) { setErr((e as Error).message); q.reload(); }
  };

  if (q.loading && !q.data) return <div className="st" style={{ gap: 8 }}>{[0, 1, 2].map((i) => <Skeleton key={i} h={56} />)}</div>;
  return (
    <section className="t ch">
      <div className="fx sp">
        <div className="st" style={{ gap: 2 }}>
          <h2 style={{ fontSize: 20 }}>Chapters</h2>
          <span className="sm dm">{top.length ? `${top.filter((c) => c.percent_read >= 100).length} of ${top.length} read · mastery comes from your quiz and paper results` : `Add ${subjectName}'s syllabus so Pal knows what to study next.`}</span>
        </div>
        <button type="button" className={top.length ? "btn" : "btn pri"} onClick={() => setAdding((a) => !a)}>{adding ? "Close" : top.length ? "Rescan syllabus" : "Add syllabus"}</button>
      </div>
      <ErrorNote>{err}</ErrorNote>
      {!top.length && !adding && (
        <div className="fx" style={{ gap: 12, flexWrap: "nowrap" }}>
          <Pal state="thinking" size={56} />
          <span className="sm dm">Snap the syllabus pages (or paste the list). Pal turns them into chapters, then tracks how much you&apos;ve read and how well tests go.</span>
        </div>
      )}
      {adding && <AddSyllabus subjectId={subjectId} replace={top.length > 0} onSaved={() => (setAdding(false), q.reload())} />}
      {top.length > 0 && (
        <ol className="ch-list">
          {top.map((c) => (
            <li key={c.id}>
              <div className="st" style={{ gap: 2, flex: 1, minWidth: 0 }}>
                <b>{c.title}</b>
                <span className="sm dm">{c.minutesStudied ? `${c.minutesStudied} min studied` : "Not studied yet"} · {c.mastery === null ? "not tested yet" : `mastery ${c.mastery}%`}{c.examIds.length ? " · in an exam" : ""}</span>
                <div className="ch-bar" aria-hidden><i style={{ width: `${c.percent_read}%` }} /></div>
              </div>
              <label className="ch-read">
                <span className="sr-only">How much of {c.title} you have read</span>
                <input type="range" min={0} max={100} step={25} value={c.percent_read} onChange={(e) => void setRead(c, Number(e.target.value))} />
                <span className="sm">{c.percent_read}%</span>
              </label>
              <Link className="btn" href={`/focus?subject=${subjectId}&topic=${c.id}`}>Focus</Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function AddSyllabus({ subjectId, replace, onSaved }: { subjectId: string; replace: boolean; onSaved: () => void }) {
  const [mode, setMode] = useState<"photo" | "text">("photo");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [scan, setScan] = useState<Scan | null>(null);
  const [keep, setKeep] = useState<boolean[]>([]);

  const read = async (files?: File[]) => {
    setBusy(true);
    setErr(null);
    try {
      // Photos are shrunk first, then sent in groups that fit one request (max 6 per AI call), read in turns and merged.
      const small = files?.length ? await Promise.all(files.map(shrinkImage)) : [];
      small.forEach((f) => checkSize(f, f.type === "application/pdf" ? "That PDF" : "That photo"));
      const batches: (File[] | null)[] = small.length ? batchBySize(small, 6) : [null];
      const parts: Scan[] = [];
      for (const b of batches) {
        const form = new FormData();
        form.set("subjectId", subjectId);
        if (b) b.forEach((f) => form.append("file", f));
        else form.set("text", text);
        parts.push(await api<Scan>("/api/syllabus/scan", { body: form }));
      }
      const merged = parts.reduce((m, p) => ({ ...m, draft: [...m.draft, ...p.draft], report: { ...m.report, read: m.report.read + p.report.read, notRead: [...m.report.notRead, ...p.report.notRead] } }));
      setScan(merged);
      setKeep(merged.draft.map(() => true));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const save = async () => {
    if (!scan) return;
    setBusy(true);
    try {
      await api("/api/chapters", { body: { subjectId, chapters: scan.draft.filter((_, i) => keep[i]).map((d) => ({ title: d.title, topics: d.topics })), replace, source: "scan" } });
      onSaved();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };

  if (scan)
    return (
      <div className="st" style={{ gap: 10 }}>
        <b>Pal found {scan.draft.length} chapters. Untick any that are wrong.</b>
        {scan.report.notRead.length > 0 && <p className="sm dm">Couldn&apos;t read: {scan.report.notRead.map((n) => `${n.what} (${n.why})`).join("; ")}</p>}
        <ul className="ch-draft">
          {scan.draft.map((d, i) => (
            <li key={i}><label><input type="checkbox" checked={keep[i]} onChange={() => setKeep(keep.map((k, j) => (j === i ? !k : k)))} /> <b>{d.title}</b>{d.unclear ? <span className="tag">check</span> : null}{d.topics.length ? <span className="sm dm"> · {d.topics.join(", ")}</span> : null}</label></li>
          ))}
        </ul>
        <span className="gp-note">{scan.disclaimer}</span>
        <ErrorNote>{err}</ErrorNote>
        <div className="fx" style={{ gap: 8, justifyContent: "flex-end" }}>
          <button type="button" className="btn" onClick={() => setScan(null)}>Back</button>
          <button type="button" className="btn pri" disabled={busy || !keep.some(Boolean)} onClick={() => void save()}>Save {keep.filter(Boolean).length} chapters</button>
        </div>
      </div>
    );
  return (
    <div className="st" style={{ gap: 10 }}>
      <div className="seg" role="tablist">
        <button type="button" role="tab" aria-selected={mode === "photo"} onClick={() => setMode("photo")}>Photos</button>
        <button type="button" role="tab" aria-selected={mode === "text"} onClick={() => setMode("text")}>Paste or type</button>
      </div>
      {mode === "photo" ? (
        <PhotoBatch label="Snap the syllabus pages" doneLabel="Read syllabus" max={18} accept="image/jpeg,image/png,image/webp,application/pdf" busy={busy} onDone={(f) => void read(f)} />
      ) : (
        <>
          <textarea className="in" style={{ minHeight: 140, padding: 12 }} maxLength={8000} value={text} onChange={(e) => setText(e.target.value)} placeholder={"1. Forces and motion\n2. Energy\n3. Waves"} />
          <div className="fx sp"><MicButton label="Read them out" onText={(t) => setText((x) => (x.trim() ? `${x.trimEnd()}\n${t}` : t))} /><button type="button" className="btn pri" disabled={busy || text.trim().length < 3} onClick={() => void read()}>{busy ? "Reading…" : "Read chapters"}</button></div>
        </>
      )}
      <ErrorNote>{err}</ErrorNote>
    </div>
  );
}
