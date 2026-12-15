"use client";
import { useConfirm } from "@/components/gp/confirm";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { api, fmtMin, useApi } from "@/lib/client";
import { Bar, ErrorNote, Skeleton } from "@/components/gp/ui";
import { Empty } from "@/components/gp/empty";
import { Select } from "@/components/gp/select";

const STEPS = [
  ["Get a real paper", "Download a past paper and its mark scheme from your board (see the guide on this page)."],
  ["Sit it timed", "Press \u201cSit a timed paper\u201d. The timer is the real exam length and counts as focus time."],
  ["Mark it honestly", "Use the official mark scheme. Enter your score and, for each lost mark, the topic."],
  ["See your grade", "Add the board\u2019s grade thresholds. GrindPal shows your grade, marks to the next one, and your weakest topics."],
] as const;

const BOARDS = [
  { id: "cie", name: "Cambridge", papers: "On the Cambridge International website (School Support Hub, or the free sample papers on each syllabus page). Your teacher can also give you recent ones.", grades: "Each session has a grade threshold table (PDF) on the Cambridge website. Find your paper code (e.g. 0625/42) and copy the A*/A/B/C marks." },
  { id: "edx", name: "Edexcel", papers: "On the Pearson Qualifications website: pick your qualification, then Course materials \u2192 Exam materials.", grades: "Pearson publishes grade boundaries for every series. Copy the 9\u20134 (or A*\u2013E) boundaries for your paper." },
  { id: "bd", name: "SSC/HSC", papers: "Board question papers from previous years, from your school or your education board\u2019s website.", grades: "Grades are fixed by percentage: A+ 80, A 70, A\u2212 60, B 50, C 40, D 33. Log it out of 100 and read your grade from the percentage GrindPal shows." },
] as const;

/**
 * Past papers, for senior (O/A Level, IGCSE) students.
 * Research: past papers are their main revision tool, but they rush through them without learning from mistakes,
 * practise untimed, and don't know how raw marks turn into grades (boards publish a threshold table every session).
 * So: log each paper, sit it timed, keep a mistake log by topic, and see the grade from the real thresholds you enter.
 * All rules, no AI.
 */
type Mistake = { topic: string; note: string; marks: number };
type Paper = {
  id: string; subject_id: string | null; board: string; code: string | null; year: number; session: string; paper: string;
  score: number | null; max_score: number; minutes: number | null; limit_minutes: number | null;
  thresholds: Record<string, number>; mistakes: Mistake[]; done_on: string; subjects: { name: string; color: string } | null;
};
type Subj = { id: string; name: string; color: string };

const SESSIONS = [{ value: "may_june", label: "May/June" }, { value: "oct_nov", label: "Oct/Nov" }, { value: "feb_mar", label: "Feb/Mar" }, { value: "jan", label: "January" }];
const GRADES = ["A*", "A", "B", "C", "D", "E"];
const sessionLabel = (s: string) => SESSIONS.find((x) => x.value === s)?.label ?? s;

/** Highest grade whose threshold the score reaches. Only from thresholds the student copied from the board's table. */
function gradeFor(score: number | null, t: Record<string, number>) {
  if (score === null) return null;
  const hit = GRADES.filter((g) => typeof t[g] === "number").sort((a, b) => (t[b] ?? 0) - (t[a] ?? 0)).find((g) => score >= t[g]);
  return hit ? { grade: hit } : null;
}
function nextGrade(score: number | null, t: Record<string, number>) {
  if (score === null) return null;
  const above = GRADES.filter((g) => typeof t[g] === "number" && t[g] > score).sort((a, b) => t[a] - t[b])[0];
  return above ? { grade: above, need: Math.ceil(t[above] - score) } : null;
}

export default function PastPapers() {
  const [confirm, confirmUi] = useConfirm();
  const papers = useApi<{ papers: Paper[] }>("/api/papers");
  const subs = useApi<{ subjects: Subj[] }>("/api/subjects");
  const [adding, setAdding] = useState<null | "log" | "timed">(null);
  const [open, setOpen] = useState<string | null>(null);
  const me = useApi<{ profile: { curriculum?: string | null } }>("/api/me");
  const [picked, setBoard] = useState<(typeof BOARDS)[number]["id"] | null>(null);
  const cur = me.data?.profile.curriculum;
  const board = picked ?? (cur === "edexcel" ? "edx" : cur === "national_bd" ? "bd" : "cie");
  const [err, setErr] = useState<string | null>(null);
  const list = useMemo(() => papers.data?.papers ?? [], [papers.data]);
  const subjects = subs.data?.subjects ?? [];

  // Rules-based insights
  const scored = list.filter((p) => p.score !== null);
  const avg = scored.length ? Math.round(scored.reduce((t, p) => t + (100 * (p.score ?? 0)) / p.max_score, 0) / scored.length) : null;
  const minutes = list.reduce((t, p) => t + (p.minutes ?? 0), 0);
  const overTime = list.filter((p) => p.minutes && p.limit_minutes && p.minutes > p.limit_minutes).length;
  const weak = useMemo(() => {
    const m = new Map<string, { marks: number; times: number }>();
    for (const p of list) for (const x of p.mistakes ?? []) {
      const k = x.topic.trim().toLowerCase();
      const cur = m.get(k) ?? { marks: 0, times: 0 };
      m.set(k, { marks: cur.marks + (x.marks || 1), times: cur.times + 1 });
    }
    return [...m.entries()].map(([topic, v]) => ({ topic, ...v })).sort((a, b) => b.marks - a.marks).slice(0, 6);
  }, [list]);
  const bySubject = useMemo(() => {
    const m = new Map<string, { name: string; color: string; pts: number[] }>();
    for (const p of [...scored].reverse()) {
      const key = p.subject_id ?? "none";
      const cur = m.get(key) ?? { name: p.subjects?.name ?? "No subject", color: p.subjects?.color ?? "var(--dim)", pts: [] };
      cur.pts.push(Math.round((100 * (p.score ?? 0)) / p.max_score));
      m.set(key, cur);
    }
    return [...m.values()];
  }, [scored]);

  const remove = async (p: Paper) => {
    if (!(await confirm({ title: `Delete ${p.paper} (${sessionLabel(p.session)} ${p.year})?`, detail: "Your score and mistakes for this paper are deleted. This can't be undone.", action: "Delete paper" }))) return;
    const before = list;
    papers.setData({ papers: list.filter((x) => x.id !== p.id) });
    try {
      await api(`/api/papers/${p.id}`, { method: "DELETE" });
    } catch (e) {
      papers.setData({ papers: before });
      setErr((e as Error).message);
    }
  };

  return (
    <div className="st" style={{ gap: 16 }}>
      <div className="head">
        <div className="st" style={{ gap: 4 }}>
          <h1>Past papers</h1>
          <span className="dm">Sit them timed, log your mistakes, and see your grade from the real thresholds.</span>
        </div>
        <div className="fx">
          <button type="button" className="btn" onClick={() => setAdding(adding === "log" ? null : "log")} aria-expanded={adding === "log"}>Log a paper</button>
          <button type="button" className={adding ? "btn" : "btn pri"} onClick={() => setAdding(adding === "timed" ? null : "timed")} aria-expanded={adding === "timed"}>Sit a timed paper</button>
        </div>
      </div>
      {/* How it works: open for a first paper, folded away once you've logged some. */}
      <details className="t lr-modes pp-how" open={!papers.loading && list.length === 0 ? true : undefined}>
        <summary>How past papers work</summary>
        <ol className="pp-how-list">
          {STEPS.map(([title, text]) => (
            <li key={title}><b>{title}</b><span className="sm dm">{text}</span></li>
          ))}
        </ol>
      </details>
      <ErrorNote>{papers.error || err}</ErrorNote>

      {adding && <PaperForm timed={adding === "timed"} subjects={subjects} onDone={() => (setAdding(null), papers.reload())} onCancel={() => setAdding(null)} />}

      {papers.loading && !papers.data ? <Skeleton h={120} /> : <div className="g a start pg-stats">
        <div className="c3 t solid pg-stat" style={{ background: "var(--lav)" }}><span className="big" style={{ fontSize: 34 }}>{list.length}</span><span className="sm dm">papers done</span></div>
        <div className="c3 t solid pg-stat" style={{ background: "var(--orange)" }}><span className="big" style={{ fontSize: 34 }}>{avg === null ? "–" : `${avg}%`}</span><span className="sm dm">average score</span></div>
        <div className="c3 t"><span className="big" style={{ fontSize: 30 }}>{fmtMin(minutes)}</span><span className="sm dm">under exam conditions</span></div>
        <div className="c3 t"><span className="big" style={{ fontSize: 30, color: overTime ? "var(--orange)" : undefined }}>{overTime}</span><span className="sm dm">went over time</span></div>
      </div>}

      <div className="work-layout">
        <section className="st" style={{ gap: 12, minWidth: 0 }}>
          {papers.loading ? (
            <div className="t work-list" aria-busy="true" aria-label="Loading papers">{[0, 1, 2].map((i) => <Skeleton key={i} h={64} />)}</div>
          ) : list.length === 0 ? (
            <section className="t work-empty">
              <Empty mood="focus" text="No papers yet." />
              <p className="dm" style={{ maxWidth: "46ch" }}>Pick a past paper from your board&apos;s website, press &ldquo;Sit a timed paper&rdquo;, and do it like the real exam. Then mark it with the mark scheme and log what you lost marks on.</p>
            </section>
          ) : (
            <div className="t work-list">
              {list.map((p) => {
                const g = gradeFor(p.score, p.thresholds ?? {});
                const n = nextGrade(p.score, p.thresholds ?? {});
                const pct = p.score === null ? null : Math.round((100 * p.score) / p.max_score);
                return (
                  <div key={p.id} className="st" style={{ gap: 0 }}>
                    <button type="button" className="row work-row pp-row" aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? null : p.id)}>
                      <span className="pp-grade num" data-none={!g || undefined}>{g?.grade ?? (pct === null ? "–" : `${pct}%`)}</span>
                      <span className="st work-main">
                        <span>{p.subjects?.name ?? "No subject"} · {p.paper}{p.code ? ` (${p.code})` : ""}</span>
                        <span className="sm dm">{sessionLabel(p.session)} {p.year} · {p.score ?? "?"}/{p.max_score}{p.minutes ? ` · ${p.minutes} min${p.limit_minutes ? ` of ${p.limit_minutes}` : ""}` : ""}{p.mistakes?.length ? ` · ${p.mistakes.length} mistake${p.mistakes.length > 1 ? "s" : ""} logged` : ""}</span>
                      </span>
                      {n && <span className="tag">{n.need} more for {n.grade}</span>}
                      {p.minutes && p.limit_minutes && p.minutes > p.limit_minutes ? <span className="tag" style={{ color: "var(--orange)" }}>over time</span> : null}
                    </button>
                    {open === p.id && <PaperDetail paper={p} onSaved={papers.reload} onDelete={() => remove(p)} onError={setErr} />}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <aside className="st merge" style={{ gap: 12 }}>
          <section className="t">
            <h2>Where you lose marks</h2>
            {weak.length ? weak.map((w) => (
              <div key={w.topic} className="st" style={{ gap: 4 }}>
                <div className="fx sp sm" style={{ flexWrap: "nowrap" }}><span style={{ textTransform: "capitalize" }}>{w.topic}</span><span style={{ color: "var(--orange)" }}>−{w.marks} marks</span></div>
                <div className="bar"><i style={{ width: `${(100 * w.marks) / weak[0].marks}%`, background: "var(--orange)" }} /></div>
              </div>
            )) : <span className="sm dm">Log mistakes on a paper and your weakest topics show up here.</span>}
            {weak.length > 0 && <p className="sm dm">Revise these first. Make flashcards from them in Study → Notes.</p>}
          </section>
          <section className="t">
            <h2>Trend by subject</h2>
            {bySubject.length ? bySubject.map((s) => (
              <div key={s.name} className="st" style={{ gap: 4 }}>
                <div className="fx sp sm"><span className="fx"><span className="dot" style={{ background: s.color }} />{s.name}</span><span className="dm">{s.pts.join(" → ")}%</span></div>
                <div className="pp-spark">{s.pts.map((v, i) => <i key={i} style={{ height: `${Math.max(6, v)}%`, background: s.color }} />)}</div>
              </div>
            )) : <span className="sm dm">Scores appear here as you log papers.</span>}
          </section>
          <section className="t">
            <h2>Where to find papers</h2>
            <div className="seg" role="tablist" aria-label="Exam board">
              {BOARDS.map((b) => <button key={b.id} type="button" role="tab" aria-selected={board === b.id} className={board === b.id ? "on" : undefined} onClick={() => setBoard(b.id)}>{b.name}</button>)}
            </div>
            {BOARDS.filter((b) => b.id === board).map((b) => (
              <div key={b.id} className="st" style={{ gap: 8 }}>
                <p className="sm"><b>Papers and mark schemes:</b> <span className="dm">{b.papers}</span></p>
                <p className="sm"><b>Grades:</b> <span className="dm">{b.grades}</span></p>
              </div>
            ))}
            <p className="sm dm">GrindPal never guesses a grade. With no thresholds it shows your percentage only.</p>
          </section>
        </aside>
      </div>
      {confirmUi}
    </div>
  );
}

function PaperForm({ timed, subjects, onDone, onCancel }: { timed: boolean; subjects: Subj[]; onDone: () => void; onCancel: () => void }) {
  const [f, setF] = useState({ subject_id: "", board: "cambridge", code: "", year: "2024", session: "may_june", paper: "Paper 1", max_score: "", score: "", limit: "90", minutes: "" });
  const [th, setTh] = useState<Record<string, string>>({});
  const [run, setRun] = useState<{ sessionId: string | null; started: number } | null>(null);
  const [now, setNow] = useState(0);
  const [busy, setBusy] = useState(false);
  const [hall, setHall] = useState(false);
  const warned10 = useRef(false);
  const warned5 = useRef(false);
  const set = (k: keyof typeof f, v: string) => setF({ ...f, [k]: v });

  useEffect(() => {
    if (!run) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [run]);

  useEffect(() => {
    document.documentElement.toggleAttribute("data-focusing", Boolean(run && hall));
    return () => document.documentElement.removeAttribute("data-focusing");
  }, [run, hall]);

  const elapsed = run ? Math.floor((now - run.started) / 1000) : 0;
  const limitS = Number(f.limit || 0) * 60;
  const left = limitS - elapsed;
  const maxMarks = Number(f.max_score || 0);
  const limitMin = Number(f.limit || 0);
  const minPerMark = maxMarks > 0 && limitMin > 0 ? limitMin / maxMarks : null;
  const targetMarksNow = minPerMark && run ? Math.min(maxMarks, Math.round(elapsed / 60 / minPerMark)) : null;
  const pctElapsed = limitS > 0 ? Math.min(100, Math.round((100 * elapsed) / limitS)) : 0;

  useEffect(() => {
    if (!run || limitS <= 0) return;
    if (left <= 600 && left > 300 && !warned10.current && limitS > 900) {
      warned10.current = true;
      toast("10 minutes left — start wrapping up and checking units.");
    }
    if (left <= 300 && left > 0 && !warned5.current && limitS > 360) {
      warned5.current = true;
      toast("5 minutes left — check every question has an answer.");
    }
  }, [run, left, limitS]);

  const toggleHall = () => {
    const next = !hall;
    setHall(next);
    if (next) void document.documentElement.requestFullscreen?.().catch(() => {});
    else if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => {});
  };

  const start = async () => {
    setBusy(true);
    warned10.current = false;
    warned5.current = false;
    let sessionId: string | null = null;
    try {
      sessionId = (await api<{ sessionId: string }>("/api/focus", { body: { taskId: null, subjectId: f.subject_id || null } })).sessionId;
    } catch {}
    setRun({ sessionId, started: Date.now() });
    setNow(Date.now());
    setBusy(false);
  };
  const stop = async () => {
    if (run?.sessionId) await api(`/api/focus/${run.sessionId}/stop`, { method: "POST" }).catch(() => {});
    if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => {});
    setHall(false);
    set("minutes", String(Math.max(1, Math.round(elapsed / 60))));
    setRun(null);
  };

  const save = async () => {
    setBusy(true);
    try {
      const thresholds = Object.fromEntries(Object.entries(th).filter(([, v]) => v !== "").map(([k, v]) => [k, Number(v)]));
      await api("/api/papers", {
        body: {
          subject_id: f.subject_id || null, board: f.board, code: f.code || null, year: Number(f.year), session: f.session, paper: f.paper,
          max_score: Number(f.max_score), score: f.score === "" ? null : Number(f.score),
          limit_minutes: f.limit ? Number(f.limit) : null, minutes: f.minutes ? Number(f.minutes) : null, thresholds,
        },
      });
      toast.success("Paper logged");
      onDone();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const over = f.score !== "" && Number(f.score) > Number(f.max_score);
  const ready = f.paper.trim() && Number(f.max_score) > 0 && Number(f.year) >= 2000 && !over;
  return (
    <form className="t pp-form" onSubmit={(e) => (e.preventDefault(), save())}>
      <div className="fx sp"><h2>{timed ? "Sit a timed paper" : "Log a paper"}</h2><button type="button" className="copy" onClick={onCancel}>Cancel</button></div>
      <div className="pp-fields">
        <div className="lb st"><span>Subject</span><Select label="Subject" placeholder="Subject" value={f.subject_id} onChange={(v) => set("subject_id", v)} options={subjects.map((s) => ({ value: s.id, label: s.name }))} /></div>
        <div className="lb st"><span>Board</span><Select label="Board" value={f.board} onChange={(v) => set("board", v)} options={[{ value: "cambridge", label: "Cambridge" }, { value: "edexcel", label: "Pearson Edexcel" }, { value: "other", label: "Other" }]} /></div>
        <label className="lb st">Paper<input className="in" value={f.paper} maxLength={60} onChange={(e) => set("paper", e.target.value)} placeholder="Paper 2" /></label>
        <label className="lb st">Code (optional)<input className="in" value={f.code} maxLength={20} onChange={(e) => set("code", e.target.value)} placeholder="5054/22" /></label>
        <label className="lb st">Year<input className="in" type="number" min={2000} max={2100} value={f.year} onChange={(e) => set("year", e.target.value)} /></label>
        <div className="lb st"><span>Session</span><Select label="Session" value={f.session} onChange={(v) => set("session", v)} options={SESSIONS} /></div>
        <label className="lb st">Time allowed (min)<input className="in" type="number" min={1} max={600} value={f.limit} onChange={(e) => set("limit", e.target.value)} /></label>
        <label className="lb st">Total marks<input className="in" type="number" min={1} max={1000} value={f.max_score} onChange={(e) => set("max_score", e.target.value)} placeholder="80" /></label>
      </div>

      {timed && (
        <div className="pp-timer" data-over={run && left < 0 ? "" : undefined}>
          {!run ? (
            <>
              <span className="sm dm">Put your phone away, open the paper, and start. Mark it with the mark scheme when the time is up.</span>
              <button type="button" className="btn pri" disabled={busy || !f.limit} onClick={start}>Start {f.limit} min</button>
            </>
          ) : (
            <div className="st" style={{ flex: 1, gap: 12, width: "100%" }}>
              <div className="fx sp" style={{ gap: 12 }}>
                <span className="big" role="timer" style={{ fontSize: hall ? 56 : 40 }}>{left < 0 ? "+" : ""}{String(Math.floor(Math.abs(left) / 60)).padStart(2, "0")}:{String(Math.abs(left) % 60).padStart(2, "0")}</span>
                <div className="fx" style={{ gap: 8 }}>
                  <button type="button" className="btn" onClick={toggleHall}>{hall ? "Exit Exam Hall" : "Exam Hall fullscreen"}</button>
                  <button type="button" className="btn pri" onClick={stop}>I&apos;ve finished</button>
                </div>
              </div>
              <Bar percent={pctElapsed} color={left < 0 ? "var(--danger)" : left <= 300 ? "var(--orange)" : "var(--mint)"} />
              <div className="fx sp sm dm">
                <span>
                  {left < 0
                    ? "Time's up. In the real exam you'd stop now. Note how far over you went."
                    : left <= 300
                      ? "5-minute warning: finish up and check unanswered questions."
                      : left <= 600
                        ? "10-minute warning: check units and working."
                        : "Exam conditions. Pal is keeping time."}
                </span>
                {minPerMark !== null && (
                  <span className="tag" style={{ color: left <= 300 ? "var(--orange)" : "var(--mint)" }}>
                    {minPerMark.toFixed(1)} min/mark · pace: ~{targetMarksNow}/{maxMarks} marks
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {!run && (
        <>
          <div className="pp-fields">
            <label className="lb st">Your score<input className="in" type="number" min={0} max={1000} step="0.5" value={f.score} onChange={(e) => set("score", e.target.value)} placeholder="Mark it first" aria-invalid={over || undefined} />{over && <span className="sm" role="alert" style={{ color: "var(--orange)" }}>Score can&apos;t be more than the total marks.</span>}</label>
            <label className="lb st">Minutes taken<input className="in" type="number" min={1} max={600} value={f.minutes} onChange={(e) => set("minutes", e.target.value)} /></label>
          </div>
          <details className="gp-details">
            <summary className="sm">Grade thresholds for this paper (from the board&apos;s table)</summary>
            <div className="pp-fields" style={{ marginTop: 8 }}>
              {GRADES.map((g) => (
                <label key={g} className="lb st">{g}<input className="in" type="number" min={0} max={1000} value={th[g] ?? ""} onChange={(e) => setTh({ ...th, [g]: e.target.value })} /></label>
              ))}
            </div>
            <span className="sm dm">Find them in your board&apos;s grade threshold table for that session. GrindPal never guesses thresholds.</span>
          </details>
          <button className="btn pri" style={{ alignSelf: "flex-start" }} disabled={busy || !ready}>{busy ? "Saving…" : "Save paper"}</button>
        </>
      )}
    </form>
  );
}

/** Score against the board's thresholds: where you are, and how far to the next line. */
function Ladder({ paper }: { paper: Paper }) {
  const t = paper.thresholds ?? {};
  const lines = GRADES.filter((g) => typeof t[g] === "number").map((g) => ({ g, at: t[g] }));
  if (paper.score === null || !lines.length) return null;
  const pos = (v: number) => `${Math.min(100, (100 * v) / paper.max_score)}%`;
  const next = nextGrade(paper.score, t);
  return (
    <div className="st" style={{ gap: 8 }} role="img" aria-label={`Score ${paper.score} of ${paper.max_score}. ${lines.map((l) => `${l.g} at ${l.at}`).join(", ")}.`}>
      <b className="sm">Your score against the thresholds</b>
      <div style={{ position: "relative", height: 30, borderRadius: 10, background: "var(--raised)" }}>
        <i style={{ position: "absolute", inset: "0 auto 0 0", width: pos(paper.score), borderRadius: 10, background: "var(--lav)" }} />
        {lines.map((l) => <span key={l.g} style={{ position: "absolute", left: pos(l.at), top: -3, bottom: -3, borderLeft: `2px dashed ${next?.grade === l.g ? "var(--mint)" : "var(--dim)"}` }} />)}
      </div>
      <div style={{ position: "relative", height: 18 }} className="sm dm">
        {lines.map((l) => <span key={l.g} style={{ position: "absolute", left: pos(l.at), transform: "translateX(-50%)", color: next?.grade === l.g ? "var(--mint)" : undefined }}>{l.g} {l.at}</span>)}
      </div>
    </div>
  );
}

function PaperDetail({ paper, onSaved, onDelete, onError }: { paper: Paper; onSaved: () => void; onDelete: () => void; onError: (e: string) => void }) {
  const [m, setM] = useState({ topic: "", marks: "1", note: "" });
  const mistakes = paper.mistakes ?? [];
  const save = async (next: Mistake[]) => {
    try {
      await api(`/api/papers/${paper.id}`, { method: "PATCH", body: { mistakes: next } });
      onSaved();
    } catch (e) {
      onError((e as Error).message);
    }
  };
  return (
    <div className="pp-detail">
      <Ladder paper={paper} />
      <b className="sm">Mistake log</b>
      <p className="sm dm">For each question you lost marks on: which topic, how many marks, and why (didn&apos;t know it, misread the command word, ran out of time…).</p>
      {mistakes.map((x, i) => (
        <div key={i} className="row" style={{ minHeight: 40 }}>
          <span className="tag" style={{ color: "var(--orange)" }}>−{x.marks}</span>
          <span className="st" style={{ flex: 1, gap: 0 }}><b className="sm">{x.topic}</b>{x.note && <span className="sm dm">{x.note}</span>}</span>
          <button type="button" className="copy" onClick={() => save(mistakes.filter((_, j) => j !== i))}>Remove</button>
        </div>
      ))}
      <form className="fx" style={{ gap: 8 }} onSubmit={(e) => (e.preventDefault(), m.topic.trim() && (save([...mistakes, { topic: m.topic.trim(), marks: Number(m.marks) || 1, note: m.note.trim() }]), setM({ topic: "", marks: "1", note: "" })))}>
        <input className="in" aria-label="Topic" placeholder="Topic, e.g. Moments" maxLength={80} style={{ flex: "2 1 160px", minHeight: 40 }} value={m.topic} onChange={(e) => setM({ ...m, topic: e.target.value })} />
        <input className="in" aria-label="Marks lost" type="number" min={0} max={100} style={{ width: 80, minHeight: 40 }} value={m.marks} onChange={(e) => setM({ ...m, marks: e.target.value })} />
        <input className="in" aria-label="Why" placeholder="Why? (optional)" maxLength={300} style={{ flex: "3 1 200px", minHeight: 40 }} value={m.note} onChange={(e) => setM({ ...m, note: e.target.value })} />
        <button className="btn" style={{ minHeight: 40 }} disabled={!m.topic.trim()}>Add</button>
      </form>
      <div className="fx sp" style={{ marginTop: 4 }}>
        <span className="sm dm">Done on {new Date(`${paper.done_on}T12:00:00`).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" })}</span>
        <button type="button" className="copy" onClick={onDelete}>Delete paper</button>
      </div>
    </div>
  );
}
