"use client";
import { haptic } from "@/components/gp/haptic";
import { toast } from "sonner";
import FuseButton from "@/components/rb/FuseButton";
import { Pal } from "@/components/gp/pal";
import { useEffect, useRef, useState } from "react";
import { api, fmtMin, useApi } from "@/lib/client";
import { CountUp } from "@/components/gp/motion";
import { ErrorNote, Segmented } from "@/components/gp/ui";
import { Select } from "@/components/gp/select";
import { matchNote } from "@/lib/note-match";

type Focus = { open: { id: string; subject_id: string | null; task_id: string | null; started_at: string; planned_minutes: number | null } | null; todayMinutes: number; weekMinutes: number; sessions: { id: string; subject_id: string | null; minutes: number; started_at: string; note: string | null }[] };
type Subjects = { subjects: { id: string; name: string; color: string; topics: { id: string; title: string; status: string }[] }[] };
type Hit = { id: string; title: string; subject_id: string | null; kind: "task" | "topic"; on: boolean };
type Tasks = { tasks: { id: string; title: string; subject_id: string | null }[] };
type Study = { nextUp: { subject: { id: string; name: string }; reasons: string[]; suggestedMinutes: number }[] };
// A pause closes the server session (so the time so far is saved) and resuming opens a new one.
type Paused = { lastId: string; left: number; subjectId: string | null; taskId: string | null; saved: number };

const LEN = { focus: 25, custom: 45, short: 5, long: 15 } as const;

// A short two-note chime when a timer ends. Web Audio, so no sound file to ship.
function chime() {
  try {
    const ctx = new AudioContext();
    [660, 880].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.18);
      g.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + i * 0.18 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.18 + 0.5);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.18);
      o.stop(ctx.currentTime + i * 0.18 + 0.55);
    });
  } catch {}
}

export default function FocusPage() {
  const focus = useApi<Focus>("/api/focus");
  const subs = useApi<Subjects>("/api/subjects");
  const tasks = useApi<Tasks>("/api/tasks?status=open");
  const [mode, setMode] = useState<keyof typeof LEN>("focus");
  const [subject, setSubject] = useState("");
  const [custom, setCustom] = useState(45);
  const [note, setNote] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [task, setTask] = useState("");
  const [now, setNow] = useState(0); // set by the ticking effect; Date.now() can't run during prerender
  const [breakAt, setBreakAt] = useState(0); // breaks run only in the browser: they aren't study time
  const [result, setResult] = useState<{ id: string; minutes: number; taskId: string | null; subjectId: string | null; noted?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const stopping = useRef(false);
  const study = useApi<Study>("/api/study");
  const [paused, setPaused] = useState<Paused | null>(null);
  const [chain, setChain] = useState(0); // minutes saved by earlier parts of this paused-and-resumed session
  const [resumeTotal, setResumeTotal] = useState(0);
  const [ask, setAsk] = useState("");
  const [plan, setPlan] = useState<string | null>(null);

  const open = focus.data?.open ?? null;
  const running = !!open || !!breakAt;
  const isBreak = mode === "short" || mode === "long";
  const planned = mode === "custom" ? custom : LEN[mode];
  const total = open && resumeTotal ? resumeTotal : (open ? open.planned_minutes ?? LEN.focus : planned) * 60;
  const since = open ? new Date(open.started_at).getTime() : breakAt;
  const elapsed = running && now ? Math.max(0, Math.floor((now - since) / 1000)) : 0;
  const left = paused && !open ? paused.left : Math.max(0, total - elapsed);
  const pct = running ? Math.min(100, (100 * elapsed) / total) : 0;
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  const name = (id: string | null) => subs.data?.subjects.find((s) => s.id === id)?.name ?? "General";
  const taskTitle = (id: string | null) => tasks.data?.tasks.find((t) => t.id === id)?.title;

  const stop = async () => {
    if (!open || stopping.current) return;
    stopping.current = true;
    setBusy(true);
    try {
      const r = await api<{ minutes: number }>(`/api/focus/${open.id}/stop`, { method: "POST" });
      setResult({ id: open.id, minutes: r.minutes + chain, taskId: open.task_id, subjectId: open.subject_id });
      setChain(0);
      setResumeTotal(0);
      setNote("");
      focus.reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      stopping.current = false;
      setBusy(false);
    }
  };

  const pause = async () => {
    if (!open || stopping.current) return;
    stopping.current = true;
    setBusy(true);
    try {
      const r = await api<{ minutes: number }>(`/api/focus/${open.id}/stop`, { method: "POST" });
      setPaused({ lastId: open.id, left, subjectId: open.subject_id, taskId: open.task_id, saved: chain + r.minutes });
      setChain(0);
      setResumeTotal(0);
      focus.reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      stopping.current = false;
      setBusy(false);
    }
  };
  const resume = async () => {
    if (!paused) return;
    setBusy(true);
    try {
      await api("/api/focus", { body: { subjectId: paused.subjectId, taskId: paused.taskId, minutes: Math.max(1, Math.ceil(paused.left / 60)) } });
      setChain(paused.saved);
      setResumeTotal(paused.left);
      setPaused(null);
      setNow(Date.now());
      focus.reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const endPaused = () => {
    if (!paused) return;
    setResult({ id: paused.lastId, minutes: paused.saved, taskId: paused.taskId, subjectId: paused.subjectId });
    setNote("");
    setPaused(null);
  };
  const askPal = async () => {
    setErr(null);
    setBusy(true);
    try {
      setPlan((await api<{ plan: string }>("/api/coach", { body: { note: ask } })).plan);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const tip = study.data?.nextUp[0];

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (n - since >= total * 1000) {
        chime();
        if (open) {
          haptic("success");
          void stop();
        } else setBreakAt(0);
      }
    }, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, since, total]);

  useEffect(() => {
    if (!running) return;
    const was = document.title;
    document.title = `${mm}:${ss} · ${open ? "Focus" : "Break"}`;
    return () => void (document.title = was);
  }, [running, mm, ss, open]);

  const start = async () => {
    setErr(null);
    setResult(null);
    if (isBreak) {
      setBreakAt(Date.now());
      setNow(Date.now());
      return;
    }
    setBusy(true);
    try {
      await api("/api/focus", { body: { subjectId: subject || null, taskId: task || null, minutes: planned } });
      setNow(Date.now());
      focus.reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const finishTask = async (id: string) => {
    setBusy(true);
    try {
      await api(`/api/tasks/${id}`, { method: "PATCH", body: { status: "done" } });
      setResult((r) => r && { ...r, taskId: null });
      setTask("");
      tasks.reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const saveNote = async () => {
    if (!result) return;
    setBusy(true);
    try {
      await api(`/api/focus/${result.id}`, { method: "PATCH", body: { note } });
      setResult({ ...result, noted: true });
      focus.reload();
      // What the note mentions: open tasks and not-yet-covered topics, ticked by default.
      const pool: Omit<Hit, "on">[] = [
        ...(tasks.data?.tasks ?? []).map((t) => ({ ...t, kind: "task" as const })),
        ...(subs.data?.subjects ?? []).flatMap((sub) => sub.topics.filter((t) => t.status !== "covered").map((t) => ({ id: t.id, title: t.title, subject_id: sub.id, kind: "topic" as const }))),
      ];
      setHits(matchNote(note, pool, result.subjectId).map((h) => ({ ...h, on: true })));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const countHits = async () => {
    setBusy(true);
    try {
      for (const h of hits.filter((x) => x.on))
        await api(h.kind === "task" ? `/api/tasks/${h.id}` : `/api/topics/${h.id}`, { method: "PATCH", body: { status: h.kind === "task" ? "done" : "covered" } });
      setHits([]);
      tasks.reload();
      subs.reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const takeBreak = () => {
    setResult(null);
    setMode("short");
    setBreakAt(Date.now());
    setNow(Date.now());
  };
  const palState = result ? "celebrate" : open ? (left === 0 ? "done" : "focus") : breakAt ? "sleepy" : "idle";

  const R = 132, C = 2 * Math.PI * R;
  return (
    <div className="st" style={{ gap: 14 }}>
    <div className="head">
      <div className="st" style={{ gap: 4 }}>
        <h1 className="ta"><span>Focus</span></h1>
        <span className="dm">{focus.data ? `${fmtMin(focus.data.todayMinutes)} today · ${fmtMin(focus.data.weekMinutes)} this week` : "One timer. Every minute counts."}</span>
      </div>
    </div>
    <div className="gp-grid" style={{ alignItems: "start" }}>
      <section className="t hero" style={{ gridColumn: "span 7", alignItems: "center", gap: 22, padding: 24 }}>
        <Segmented label="Timer length" value={open ? (open.planned_minutes && open.planned_minutes !== LEN.focus ? "custom" : "focus") : mode} onChange={(m) => !running && (setMode(m), setResult(null))} options={[{ value: "focus", label: "Focus 25" }, { value: "custom", label: "Custom" }, { value: "short", label: "Break 5" }, { value: "long", label: "Long 15" }]} />
        <div style={{ position: "relative", width: "min(300px, 78vw)", aspectRatio: "1" }}>
          <svg viewBox="0 0 300 300" width="100%" height="100%" style={{ transform: "rotate(-90deg)" }} aria-hidden>
            <circle cx="150" cy="150" r={R} fill="none" stroke="var(--raised)" strokeWidth="10" />
            <circle cx="150" cy="150" r={R} fill="none" stroke={isBreak && !open ? "var(--lav, var(--mint))" : "var(--mint)"} strokeWidth="10" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)} style={{ transition: "stroke-dashoffset 1s linear" }} />
          </svg>
          <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6 }}>
            <Pal state={palState} size={52} />
            <span className="gp-big" style={{ fontSize: "clamp(52px, 16vw, 68px)" }} role="timer" aria-live="off">
              {mm}:{ss}
            </span>
            <span className="gp-sub" style={{ textAlign: "center", maxWidth: 200 }}>
              {open ? taskTitle(open.task_id) ?? `Studying ${name(open.subject_id)}` : paused ? `Paused · ${fmtMin(paused.saved)} saved` : breakAt ? "Break time. Stretch, drink water." : result ? `Saved ${fmtMin(result.minutes)}. Nice work.` : isBreak ? "Rest up" : "Ready when you are"}
            </span>
          </div>
        </div>
        <div className="gp-stack" style={{ width: "100%", maxWidth: 360, gap: 12 }}>
          {result && (
            <div className="gp-tile gp-stack" style={{ gap: 10, padding: 16 }}>
              <b>+{fmtMin(result.minutes)} for {name(result.subjectId)}</b>
              {result.noted === undefined && (
                <>
                  <label className="gp-label">
                    What did you get done?
                    <textarea className="gp-input" style={{ minHeight: 84 }} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Finished Q1–6 of the physics worksheet" autoFocus />
                  </label>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button type="button" className="gp-btn gp-primary" style={{ flex: 1 }} disabled={busy || !note.trim()} onClick={saveNote}>Save note</button>
                    <button type="button" className="gp-btn" onClick={() => setResult({ ...result, noted: false })}>Skip</button>
                  </div>
                </>
              )}
              {hits.length > 0 && (
                <div className="gp-stack" style={{ gap: 8 }}>
                  <span className="gp-sub">Sounds like you finished these. Count them?</span>
                  {hits.map((h, i) => (
                    <label key={h.id} style={{ display: "flex", gap: 10, alignItems: "center", cursor: "pointer" }}>
                      <input type="checkbox" checked={h.on} onChange={() => setHits(hits.map((x, j) => (j === i ? { ...x, on: !x.on } : x)))} style={{ width: 20, height: 20, accentColor: "var(--mint)" }} />
                      <span style={{ flex: 1 }}>{h.title}</span>
                      <span className="gp-sub">{h.kind === "task" ? "Mark done" : "Topic covered"}</span>
                    </label>
                  ))}
                  <button type="button" className="gp-btn gp-primary" disabled={busy || !hits.some((h) => h.on)} onClick={countHits}>Count them</button>
                </div>
              )}
              {result.noted !== undefined && !hits.length && result.taskId && taskTitle(result.taskId) && (
                <button type="button" className="gp-btn" disabled={busy} onClick={() => finishTask(result.taskId!)}>
                  Mark “{taskTitle(result.taskId)}” done
                </button>
              )}
              <button type="button" className="gp-btn" onClick={takeBreak}>Take a 5 min break</button>
            </div>
          )}
          {!open && !breakAt && !paused && !result && !isBreak && (tip || plan) && (
            <div className="gp-list">
              {tip && (
                <div style={{ alignItems: "flex-start", paddingTop: 14, paddingBottom: 14 }}>
                  <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
                    <span className="gp-sub">Pal suggests</span>
                    <b>{tip.subject.name} · {tip.suggestedMinutes} min</b>
                    {tip.reasons.length > 0 && <span className="gp-sub">{tip.reasons.join(" · ")}</span>}
                  </span>
                  <button type="button" className="gp-btn" style={{ minHeight: 40 }} onClick={() => {
                    setSubject(tip.subject.id);
                    if (tip.suggestedMinutes === LEN.focus) setMode("focus");
                    else {
                      setMode("custom");
                      setCustom(tip.suggestedMinutes);
                    }
                  }}>Use</button>
                </div>
              )}
              {plan ? (
                <>
                  <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.5, fontSize: 15, display: "block" }}>{plan}</p>
                  <span className="gp-note">AI wrote this plan from your tasks and goals. AI can make mistakes, so check it against your diary.</span>
                </>
              ) : (
                <form onSubmit={(e) => (e.preventDefault(), askPal())}>
                  <input className="gp-input" style={{ flex: 1, minHeight: 42 }} maxLength={200} value={ask} onChange={(e) => setAsk(e.target.value)} placeholder="I have 40 min, tired…" aria-label="Tell Pal about this session" />
                  <button className="gp-btn" style={{ minHeight: 42 }} disabled={busy}>{busy ? "…" : "Plan it"}</button>
                </form>
              )}
            </div>
          )}
          {mode === "custom" && !open && !breakAt && !paused && (
            <div className="gp-label" style={{ alignItems: "center" }}>
              How long?
              <div className="gp-stepper">
                <button type="button" aria-label="5 minutes less" onClick={() => setCustom((m) => Math.max(5, m - 5))}>−</button>
                <output aria-live="polite">{custom} min</output>
                <button type="button" aria-label="5 minutes more" onClick={() => setCustom((m) => Math.min(240, m + 5))}>+</button>
              </div>
            </div>
          )}
          {!isBreak && !open && !paused && (
            <>
              <Select
                label="Task"
                value={task}
                onChange={(id) => {
                  setTask(id);
                  const t = tasks.data?.tasks.find((x) => x.id === id);
                  if (t?.subject_id) setSubject(t.subject_id);
                }}
                options={[{ value: "", label: "No task, just study" }, ...(tasks.data?.tasks ?? []).map((t) => ({ value: t.id, label: t.title }))]}
              />
              <Select
                label="Subject"
                value={subject}
                onChange={setSubject}
                options={[{ value: "", label: "No subject" }, ...(subs.data?.subjects ?? []).map((s) => ({ value: s.id, label: s.name }))]}
              />
              <QuickAdd subjectId={subject} onTask={(id) => (tasks.reload(), setTask(id))} />
            </>
          )}
          <ErrorNote>{err || focus.error}</ErrorNote>
          {open ? (
            left === 0 ? (
              <button type="button" className="gp-btn gp-primary" style={{ minHeight: 54 }} disabled={busy} onClick={stop}>{busy ? "Saving…" : "Save session"}</button>
            ) : (
              <div style={{ display: "flex", gap: 10 }}>
                <button type="button" className="gp-btn" style={{ flex: 1, minHeight: 54 }} disabled={busy} onClick={pause}>Pause</button>
                <span style={{ flex: 1, display: "grid" }}>
                  <FuseButton label={busy ? "Saving…" : "Finish early"} undoLabel="Undo" doneLabel="Saved" commitOn="fuseEnd" undoWindow={3000} pauseOnHover={false} color="#15101b" background="#a6e3d3" fuseColor="#15101b" size="lg" radius={999} disabled={busy} onFuseEnd={() => void stop()} />
                </span>
              </div>
            )
          ) : paused ? (
            <div style={{ display: "flex", gap: 10 }}>
              <button type="button" className="gp-btn" style={{ flex: 1, minHeight: 54 }} disabled={busy} onClick={endPaused}>End</button>
              <button type="button" className="gp-btn gp-primary" style={{ flex: 1, minHeight: 54 }} disabled={busy} onClick={resume}>Resume</button>
            </div>
          ) : breakAt ? (
            <button type="button" className="gp-btn" style={{ minHeight: 54 }} onClick={() => setBreakAt(0)}>
              End break
            </button>
          ) : (
            <button type="button" className="gp-btn gp-primary" style={{ minHeight: 54 }} disabled={busy || focus.loading} onClick={start}>
              {isBreak ? `Start ${LEN[mode]} min break` : `Start ${planned} min focus`}
            </button>
          )}
          <p className="gp-sub" style={{ textAlign: "center" }}>Every minute you study counts, even if you stop early or close the app. Breaks don’t count.</p>
        </div>
      </section>

      <div className="gp-stack" style={{ gridColumn: "span 5", gap: 12 }}>
        <div className="gp-list gp-stats" style={{ gridTemplateColumns: "repeat(2, 1fr)" }}>
          <div>
            <b>{focus.data ? <CountUp value={focus.data.todayMinutes} format={fmtMin} /> : "–"}</b>
            <span className="gp-sub">today</span>
          </div>
          <div>
            <b>{focus.data ? <CountUp value={focus.data.weekMinutes} format={fmtMin} /> : "–"}</b>
            <span className="gp-sub">this week</span>
          </div>
        </div>
        <div className="gp-sec">
          <h2>Recent sessions</h2>
        </div>
        {focus.data && focus.data.sessions.length === 0 ? (
          <p className="gp-dim" style={{ padding: "0 4px" }}>Your sessions will show here.</p>
        ) : (
          <div className="gp-list">
            {(focus.data?.sessions ?? []).slice(0, 6).map((s) => (
              <div key={s.id}>
                <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
                  {name(s.subject_id)}
                  {s.note && <span className="gp-sub" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.note}</span>}
                </span>
                <span className="gp-sub">{new Date(s.started_at).toLocaleDateString("en", { weekday: "short" })}</span>
                <b style={{ width: 56, textAlign: "right" }}>{s.minutes} min</b>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
    </div>
  );
}

/** Add a task (to study now) or a goal without leaving Focus. */
function QuickAdd({ subjectId, onTask }: { subjectId: string; onTask: (id: string) => void }) {
  const [kind, setKind] = useState<"task" | "goal" | null>(null);
  const [text, setText] = useState("");
  const [target, setTarget] = useState(120);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const submit = async () => {
    if (!text.trim()) return;
    setBusy(true);
    setErr(null);
    try {
      if (kind === "task") {
        const r = await api<{ tasks: { id: string }[] }>("/api/tasks", { body: { tasks: [{ title: text.trim(), ...(subjectId ? { subject_id: subjectId } : {}) }] } });
        if (r.tasks?.[0]) onTask(r.tasks[0].id);
        toast.success("Task added and picked for this session");
      } else {
        await api("/api/goals", { body: { title: text.trim(), kind: "study_minutes", target } });
        toast.success("Goal added. This session counts towards it.");
      }
      setText("");
      setKind(null);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  if (!kind)
    return (
      <div className="fx" style={{ justifyContent: "center" }}>
        <button type="button" className="copy" onClick={() => setKind("task")}>+ New task</button>
        <button type="button" className="copy" onClick={() => setKind("goal")}>+ New goal</button>
      </div>
    );
  return (
    <form className="row" style={{ flexWrap: "wrap", padding: 10 }} onSubmit={(e) => (e.preventDefault(), submit())}>
      <input className="gp-input" autoFocus aria-label={kind === "task" ? "New task" : "New goal"} maxLength={120} style={{ flex: "1 1 180px", minHeight: 44 }} value={text} onChange={(e) => setText(e.target.value)} placeholder={kind === "task" ? "e.g. Physics worksheet Q1–6" : "e.g. 2 hours of Maths this week"} />
      {kind === "goal" && (
        <label className="sm dm fx" style={{ gap: 6 }}>Minutes<input type="number" className="gp-input" min={10} max={6000} step={10} value={target} onChange={(e) => setTarget(Number(e.target.value))} style={{ width: 90, minHeight: 44 }} /></label>
      )}
      <button className="gp-btn gp-primary" style={{ minHeight: 44 }} disabled={busy || !text.trim()}>{busy ? "Adding…" : "Add"}</button>
      <button type="button" className="gp-btn" style={{ minHeight: 44 }} onClick={() => setKind(null)}>Cancel</button>
      <ErrorNote>{err}</ErrorNote>
    </form>
  );
}
