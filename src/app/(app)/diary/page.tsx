"use client";
import Link from "next/link";
import { Pal } from "@/components/gp/pal";
import { useState } from "react";
import { api } from "@/lib/client";
import { ErrorNote } from "@/components/gp/ui";
import LatticeLoader from "@/components/rb/LatticeLoader";
import SpringCheck from "@/components/rb/SpringCheck";
import { WhyThis } from "@/components/gp/why-this";

type DraftTask = { title: string; subject_id: string | null; subject: string | null; type: string; due_date: string | null; planned_for: string | null; est_minutes: number; status: string; source: string; reason: string };
type DraftExam = { title: string; subject_id: string | null; subject: string | null; exam_date: string; reason: string };
type Result = { diaryEntryId: string; tasks: DraftTask[]; exams: DraftExam[]; report: { summary: string; notUnderstood: string[] }; disclaimer: string; ai?: boolean };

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

  const input = (
    <section className="c5 st" style={{ gap: 12 }}>
      <label className="t spot diary-snap" style={{ cursor: "pointer", position: "relative" }}>
        <div className="diary-page" aria-hidden>
          <div className="diary-margin" />
          <div className="diary-scan" />
          <div className="diary-cap">Diary</div>
          <div>{photo ? photo.name : "Snap the page you wrote today"}</div>
          <div style={{ opacity: 0.6 }}>Homework, tests, due dates…</div>
        </div>
        <div className="fx sp" style={{ padding: "4px 4px 0" }}>
          <span className="sm dm">Deleted right after reading</span>
          <span className="btn" style={{ minHeight: 36 }}>{photo ? "Retake" : "Take a photo"}</span>
        </div>
        <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" disabled={!!res} style={{ position: "absolute", opacity: 0, width: 1, height: 1 }} onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
      </label>
      <div className="t">
        <label className="lb" htmlFor="typed">Or type what was set</label>
        <textarea id="typed" className="in" style={{ minHeight: 110, padding: "10px 14px", resize: "vertical" }} value={text} disabled={!!res} onChange={(e) => setText(e.target.value)} placeholder={"Physics: worksheet Q1-10\nEnglish: read ch. 4 by Wednesday\nPhysics test on Thursday"} maxLength={5000} />
      </div>
    </section>
  );

  return (
    <div className="st" style={{ gap: 14 }}>
      <div className="head">
        <div className="st" style={{ gap: 4 }}>
          <h1 className="ta"><span>Today&apos;s</span> <span>diary</span></h1>
          <span className="dm">Snap your school diary, type what was set, or both. Nothing is added until you confirm.</span>
        </div>
      </div>
      <ErrorNote>{err}</ErrorNote>
      <div className="g a">
        {input}
        <section className="c7 t" style={{ padding: 18 }}>
          {!res ? (
            busy === "read" ? (
              <div role="status" aria-live="polite" style={{ display: "grid", placeItems: "center", minHeight: 260 }}>
                <LatticeLoader label="Reading your diary…" pattern="ripple" color="var(--mint)" glow showTimer />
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
                  <button type="button" className="btn pri spec" style={{ minHeight: 50, padding: "0 24px" }} disabled={busy !== "" || (!photo && !text.trim())} onClick={read}>Read my diary</button>
                  <span className="sm dm">{photo || text.trim() ? "Ready" : "Add a photo or some text first"}</span>
                </div>
              </>
            )
          ) : (
            <>
              <div className="fx sp"><h2 style={{ fontSize: 20 }}>Check what we found</h2><span className="tag">{rows.length} found</span></div>
              <p className="sm dm">{res.report.summary}</p>
              {res.report.notUnderstood.length > 0 && (
                <div className="row" style={{ outline: "1px solid oklch(0.82 0.12 65 / .55)", flexDirection: "column", alignItems: "flex-start", gap: 4 }}>
                  <b style={{ color: "var(--orange)" }}>We couldn&apos;t read these</b>
                  {res.report.notUnderstood.map((l) => <span key={l} className="sm dm">&ldquo;{l}&rdquo;</span>)}
                </div>
              )}
              {rows.length === 0 ? (
                <p className="dm">No homework or tests found. Try adding more detail.</p>
              ) : (
                <div className="st alist">
                  {rows.map((r, i) => (
                    <div key={i} className="row" style={{ opacity: keep[i] ? 1 : 0.5, transition: "opacity .2s", flexWrap: "wrap" }}>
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
                          res.ai ? `AI read this line from your ${photo ? "photo" : "text"} and wrote the title.` : "Your typed line matched the pattern \"Subject: work by day\", so our rules read it.",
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
                <button type="button" className="btn pri spec" style={{ minHeight: 50, padding: "0 24px" }} disabled={busy !== "" || !count} onClick={save}>{busy === "save" ? "Adding…" : `Add ${count} to my plan`}</button>
                <button type="button" className="btn" onClick={() => setRes(null)}>Start over</button>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
