"use client";
import { checkSize, shrinkImage } from "@/lib/shrink";
import Link from "next/link";
import { Pal } from "@/components/gp/pal";
import { useState } from "react";
import { api } from "@/lib/client";
import { ErrorNote } from "@/components/gp/ui";
import { Skeleton } from "@/components/gp/ui";
import SpringCheck from "@/components/rb/SpringCheck";
import { WhyThis } from "@/components/gp/why-this";
import { MicButton } from "@/components/gp/mic";
import { PhotoBatch } from "@/components/gp/photo-batch";

/** Pages per AI call (matches MAX_PAGES in /api/diary). */
const PAGES = 6;

type DraftTask = { title: string; subject_id: string | null; subject: string | null; type: string; due_date: string | null; planned_for: string | null; est_minutes: number; status: string; source: string; reason: string };
type DraftExam = { title: string; subject_id: string | null; subject: string | null; exam_date: string; reason: string };
type Result = { diaryEntryId: string; tasks: DraftTask[]; exams: DraftExam[]; report: { summary: string; notUnderstood: string[] }; disclaimer: string; ai?: boolean };

export default function Diary() {
  const [text, setText] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [step, setStep] = useState("");
  const [busy, setBusy] = useState<"" | "read" | "save">("");
  const [err, setErr] = useState<string | null>(null);
  const [res, setRes] = useState<Result | null>(null);
  const [keep, setKeep] = useState<boolean[]>([]);
  const [saved, setSaved] = useState(0);

  /** Pages go to the AI in batches of PAGES (one call each); results are merged into one list to check. */
  const read = async (files: File[] = photos) => {
    setErr(null);
    setBusy("read");
    try {
      const ids: string[] = [];
      for (const [i, f] of files.entries()) {
        setStep(`Uploading page ${i + 1} of ${files.length}`);
        const form = new FormData();
        const small = await shrinkImage(f);
        checkSize(small, `Page ${i + 1}`);
        form.set("file", small);
        form.set("kind", "diary");
        ids.push((await api<{ upload: { id: string } }>("/api/uploads", { body: form })).upload.id);
      }
      const batches = ids.length ? Array.from({ length: Math.ceil(ids.length / PAGES) }, (_, b) => ids.slice(b * PAGES, b * PAGES + PAGES)) : [[]];
      const parts: Result[] = [];
      for (const [b, uploadIds] of batches.entries()) {
        setStep(batches.length > 1 ? `Reading pages ${b * PAGES + 1}–${b * PAGES + uploadIds.length} of ${ids.length}` : ids.length > 1 ? `Reading ${ids.length} pages` : "Reading your diary");
        const r: Result = await api<Result>("/api/diary", { body: { content: b === 0 ? text : "", ...(uploadIds.length ? { uploadIds } : {}) } });
        parts.push(r);
      }
      const merged = parts.reduce((m, r) => ({ ...m, tasks: [...m.tasks, ...r.tasks], exams: [...m.exams, ...r.exams], report: { summary: `${m.report.summary} ${r.report.summary}`.trim(), notUnderstood: [...m.report.notUnderstood, ...r.report.notUnderstood] } }));
      if (merged) {
        setRes(merged);
        setKeep([...merged.tasks, ...merged.exams].map(() => true));
      }
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy("");
      setStep("");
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

  const input = (
    <section className="c5 st" style={{ gap: 12 }}>
      <div className="t diary-snap">
        <PhotoBatch label="Snap your diary or add chat screenshots" doneLabel="Read pages" max={18} busy={busy === "read"} locked={!!res} onChange={setPhotos} onDone={(f) => void read(f)} />
        <span className="sm dm">Diary pages and class-chat screenshots both work. Photos are deleted right after reading. Keep names and faces out of the shot: crop or cover them first. Up to {PAGES} pages per read; more are read in turns.</span>
      </div>
      <div className="t">
        <label className="lb" htmlFor="typed">Or type what was set</label>
        <textarea id="typed" className="in" style={{ minHeight: 110, padding: "12px 16px", resize: "vertical" }} value={text} disabled={!!res} onChange={(e) => setText(e.target.value)} placeholder={"Physics: worksheet Q1-10\nEnglish: read ch. 4 by Wednesday\nPhysics test on Thursday"} maxLength={5000} />
        {!res && <MicButton label="Say what was set" onText={(t) => setText((x) => (x.trim() ? `${x.trimEnd()}\n${t}` : t))} />}
      </div>
    </section>
  );

  const stage = res ? 1 : 0;
  return (
    <div className="st" style={{ gap: 16 }}>
      <ol className="gp-steps" aria-label="Diary to plan" style={{ maxWidth: 520 }}>
        {["Photo or text", "Check what Pal read", "Add to tonight"].map((l, i) => (
          <li key={l} data-state={i < stage ? "done" : i === stage ? "now" : "next"} aria-current={i === stage ? "step" : undefined}><b>{i < stage ? "✓" : i + 1}</b><span className="sr-only">{l}</span><span aria-hidden className="gp-steps-l">{l}</span></li>
        ))}
      </ol>
      <div className="head">
        <div className="st" style={{ gap: 4 }}>
          <h1 className="ta"><span>Today&apos;s</span> <span>diary</span></h1>
          <span className="dm">Snap your school diary, type what was set, or both. Nothing is added until you confirm.</span>
        </div>
      </div>
      <ErrorNote>{err}</ErrorNote>
      <div className="g a">
        {input}
        <section className="c7 t" style={{ padding: 20 }}>
          {!res ? (
            busy === "read" ? (
              <div role="status" aria-live="polite" aria-busy="true" className="st" style={{ gap: 12 }}>
                <div className="fx sp"><h2 style={{ fontSize: 20 }}>{step || "Pal is reading your diary"}…</h2><Skeleton h={24} w={72} /></div>
                <Skeleton h={20} w="70%" />
                {[0, 1, 2, 3].map((i) => <Skeleton key={i} h={64} />)}
              </div>
            ) : (
              <>
                <h2 style={{ fontSize: 20 }}>What happens next</h2>
                <div className="st alist">
                  {[["1", "Pal reads the page", "Handwriting, shorthand like \"w/sheet\" and \"next lesson\"."], ["2", "You check it", "Untick anything wrong. Dates come from your timetable."], ["3", "Tonight's plan fills in", "Due-soon first, about 10 minutes to start."]].map(([n, t, d]) => (
                    <div key={n} className="row"><span className="mk ok">{n}</span><div className="st" style={{ gap: 0, flex: 1 }}><b>{t}</b><span className="sm dm">{d}</span></div></div>
                  ))}
                </div>
                <div className="fx" style={{ marginTop: "auto" }}>
                  <button type="button" className="btn pri spec" style={{ minHeight: 50, padding: "0 24px" }} disabled={busy !== "" || (!photos.length && !text.trim())} title={!photos.length && !text.trim() ? "Add a photo or type what was set first" : undefined} onClick={() => void read()}>Read my diary</button>
                  <span className="sm dm">{photos.length || text.trim() ? "Ready" : "Add a photo or some text first"}</span>
                </div>
              </>
            )
          ) : (
            <>
              <div className="fx sp"><h2 style={{ fontSize: 20 }}>Check what we found</h2><span className="tag">{rows.length} found</span></div>
              <p className="sm dm">{res.report.summary}</p>
              {res.report.notUnderstood.length > 0 && (
                <div className="gp-flag" role="note">
                  <b>Pal couldn&apos;t read {res.report.notUnderstood.length === 1 ? "this line" : `these ${res.report.notUnderstood.length} lines`}</b>
                  <span className="sm">Type them in yourself if they matter. Nothing here is added.</span>
                  <ul>{res.report.notUnderstood.map((l) => <li key={l}>&ldquo;{l}&rdquo;</li>)}</ul>
                </div>
              )}
              {rows.length === 0 ? (
                <p className="dm">No homework or tests found. Try adding more detail.</p>
              ) : (
                <div className="st alist">
                  {rows.map((r, i) => (
                    <div key={i} className="row gp-stagger" style={{ opacity: keep[i] ? 1 : 0.5, transition: "opacity .2s", flexWrap: "wrap", "--i": i } as React.CSSProperties}>
                      <SpringCheck
                        className="w-full"
                        checked={keep[i] ?? false}
                        onChange={(checked) => setKeep(keep.map((k, j) => (j === i ? checked : k)))}
                        strike="none"
                        doneOpacity={1}
                        ariaLabel={`Add ${r.title}`}
                        label={
                          <span className="st" style={{ gap: 0 }}>
                            <b>{r.title}</b>
                            <span className="sm dm">{[r.exam ? "Test" : null, r.subject, r.reason].filter(Boolean).join(" · ")}</span>
                          </span>
                        }
                      />
                      <input type="date" className="in" aria-label={r.exam ? "Exam date" : "Due date"} style={{ minHeight: 36, width: "auto", marginLeft: "auto" }} value={r.date} onChange={(e) => edit(i, e.target.value)} />
                      <WhyThis
                        method={res.ai ? "ai" : "rules"}
                        steps={[
                          res.ai ? `AI read this line from your ${photos.length ? "photo" : "text"} and wrote the title.` : "Your typed line matched the pattern \"Subject: work by day\", so our rules read it.",
                          r.subject ? `Matched to ${r.subject} from your subject list.` : "No subject matched, so it has none. Pick one later if needed.",
                          r.exam ? "Marked as a test because the line mentions a test or exam." : "",
                          r.reason,
                        ]}
                        limits={res.ai ? "AI can misread handwriting or guess a subject. That's why nothing saves until you tick it." : "Rules only understand clear lines. Anything unclear goes to the AI or the list above."}
                      />
                    </div>
                  ))}
                </div>
              )}
              <span className="sm dm">{res.disclaimer}</span>
              <div className="fx" style={{ marginTop: 4 }}>
                <button type="button" className="btn pri spec" style={{ minHeight: 50, padding: "0 24px" }} disabled={busy !== "" || !count} title={!count ? "Tick at least one item to add" : undefined} onClick={save}>{busy === "save" ? "Adding…" : `Add ${count} to my plan`}</button>
                <button type="button" className="btn" onClick={() => (setRes(null), setText(""))}>Start over</button>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
