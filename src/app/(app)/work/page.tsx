"use client";
import { Empty } from "@/components/gp/empty";
import { SwipeRow } from "@/components/gp/swipe-row";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { api, fmtMin, useApi } from "@/lib/client";
import { addDaysIso } from "@/lib/tonight";
import { weekLoad } from "@/lib/balance";
import { ErrorNote, Segmented, Skeleton } from "@/components/gp/ui";
import { MicButton } from "@/components/gp/mic";
import { Select } from "@/components/gp/select";
import StatusMark from "@/components/rb/StatusMark";

/**
 * My Work (guide, Level 1): every homework, test and deadline in one list,
 * each one markable as done or not done, with its due date and subject.
 */
type Task = {
  id: string; title: string; type: string; status: "todo" | "in_progress" | "done"; due_date: string | null; planned_for?: string | null;
  est_minutes: number | null; subject_id: string | null; subjects: { name: string; color: string } | null;
};
type Exam = { id: string; title: string; exam_date: string; subject_id: string | null; daysLeft: number };
type Subj = { id: string; name: string; color: string };

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const nice = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("en", { weekday: "short", day: "numeric", month: "short" });

export default function MyWork() {
  const tasks = useApi<{ tasks: Task[] }>("/api/tasks");
  const exams = useApi<{ exams: Exam[] }>("/api/exams");
  const subs = useApi<{ subjects: Subj[] }>("/api/subjects");
  const [show, setShow] = useState<"open" | "done" | "all">("open");
  const [subject, setSubject] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [rescheduling, setRescheduling] = useState(false);

  const all = useMemo(() => tasks.data?.tasks ?? [], [tasks.data]);
  const subjects = subs.data?.subjects ?? [];

  const rescheduleOverdue = async () => {
    const today = iso(new Date());
    const overdue = all.filter((t) => t.status !== "done" && t.due_date && t.due_date < today);
    if (!overdue.length) return;
    setRescheduling(true);
    setErr(null);
    try {
      const nights = weekLoad(
        all.filter((t) => t.status !== "done").map((t) => ({ id: t.id, title: t.title, due_date: t.due_date, planned_for: t.planned_for ?? null, est_minutes: t.est_minutes })),
        today,
      );
      const mins = nights.map((n) => ({ date: n.date, minutes: n.minutes }));
      const moves: { id: string; to: string }[] = [];
      for (const t of overdue) {
        const m = t.est_minutes ?? 30;
        const slot = mins.find((x) => x.minutes + m <= 90) ?? mins.reduce((a, b) => (b.minutes < a.minutes ? b : a), mins[0]);
        slot.minutes += m;
        moves.push({ id: t.id, to: slot.date });
      }
      await Promise.all(moves.map((mv) => api(`/api/tasks/${mv.id}`, { method: "PATCH", body: { due_date: mv.to, planned_for: mv.to } })));
      toast.success(`Spread ${moves.length} overdue ${moves.length === 1 ? "task" : "tasks"} onto free evenings (rules, no AI).`);
      tasks.reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setRescheduling(false);
    }
  };

  // Group by when it's due, so "what's late" and "what's next" are obvious. Dates only after data loads (no prerender dates).
  const groups = useMemo(() => {
    if (!tasks.data) return [];
    const today = iso(new Date());
    const tmr = addDaysIso(today, 1);
    const week = addDaysIso(today, 7);
    const list = all
      .filter((t) => (show === "all" ? true : show === "done" ? t.status === "done" : t.status !== "done"))
      .filter((t) => !subject || t.subject_id === subject);
    const by: Record<string, Task[]> = { Overdue: [], Today: [], Tomorrow: [], "This week": [], Later: [], "No date": [] };
    for (const t of list) {
      const d = t.due_date;
      const k = !d ? "No date" : t.status !== "done" && d < today ? "Overdue" : d === today ? "Today" : d === tmr ? "Tomorrow" : d <= week ? "This week" : d < today ? "This week" : "Later";
      by[k].push(t);
    }
    return Object.entries(by).filter(([, v]) => v.length);
  }, [tasks.data, all, show, subject]);

  // Minutes of open work due on each of the next 5 days, so a heavy day shows up before it arrives.
  const load = useMemo(() => {
    if (!tasks.data) return [];
    const today = iso(new Date());
    return [0, 1, 2, 3, 4].map((i) => {
      const d = addDaysIso(today, i);
      const min = all.filter((t) => t.status !== "done" && t.due_date === d).reduce((n, t) => n + (t.est_minutes ?? 30), 0);
      return { d, min, label: i === 0 ? "Today" : new Date(`${d}T12:00:00`).toLocaleDateString("en", { weekday: "short" }) };
    });
  }, [tasks.data, all]);
  const peak = Math.max(60, ...load.map((x) => x.min));
  const heavy = load.find((x, i) => i > 0 && x.min >= 90);

  const set = (id: string, patch: Partial<Task>) => tasks.setData({ tasks: all.map((t) => (t.id === id ? { ...t, ...patch } : t)) });

  const toggle = async (t: Task) => {
    const next = t.status === "done" ? "todo" : "done";
    set(t.id, { status: next });
    try {
      await api(`/api/tasks/${t.id}`, { method: "PATCH", body: { status: next } });
      if (next === "done") toast.success(`Done: ${t.title}`, { action: { label: "Undo", onClick: () => toggle({ ...t, status: "done" }) } });
    } catch (e) {
      set(t.id, { status: t.status });
      setErr((e as Error).message);
    }
  };

  const remove = async (t: Task) => {
    const before = all;
    tasks.setData({ tasks: all.filter((x) => x.id !== t.id) });
    try {
      await api(`/api/tasks/${t.id}`, { method: "DELETE" });
      toast(`Deleted "${t.title}"`, {
        action: {
          label: "Undo",
          onClick: async () => {
            await api("/api/tasks", { body: { tasks: [{ title: t.title, subject_id: t.subject_id, type: t.type, status: t.status, due_date: t.due_date, est_minutes: t.est_minutes }] } });
            tasks.reload();
          },
        },
      });
    } catch (e) {
      tasks.setData({ tasks: before });
      setErr((e as Error).message);
    }
  };

  const openCount = all.filter((t) => t.status !== "done").length;
  const doneCount = all.length - openCount;
  const upcoming = (exams.data?.exams ?? []).filter((e) => e.daysLeft >= 0).slice(0, 4);
  const count = (k: string) => groups.find(([n]) => n === k)?.[1].length ?? 0;
  const pct = all.length ? Math.round((100 * doneCount) / all.length) : 0;

  return (
    <div className="st" style={{ gap: 16 }}>
      <div className="head">
        <div className="st" style={{ gap: 4 }}>
          <h1>My work</h1>
          <span className="dm">Every homework, test and deadline, in one list.</span>
        </div>
        <Segmented label="Show" value={show} onChange={setShow} options={[{ value: "open", label: `To do${openCount ? ` ${openCount}` : ""}` }, { value: "done", label: "Done" }, { value: "all", label: "All" }]} />
      </div>
      <ErrorNote>{tasks.error || err}</ErrorNote>

      <AddTask subjects={subjects} onAdded={tasks.reload} />

      <div className="work-layout">
        <section className="st" style={{ gap: 12, minWidth: 0 }} aria-label="Your work">
          <div className="work-toolbar">
            {show === "open" && (
              <div className="work-counts">
                {(["Overdue", "Today", "Tomorrow", "This week"] as const).map((k) => (
                  <span key={k} className="work-count" data-warn={k === "Overdue" && count(k) > 0 ? "" : undefined}><b>{count(k)}</b>{k.toLowerCase()}</span>
                ))}
                {count("Overdue") > 0 && (
                  <button type="button" className="btn" style={{ minHeight: 36, padding: "0 14px", fontSize: 13 }} disabled={rescheduling} onClick={() => void rescheduleOverdue()}>
                    {rescheduling ? "Spreading…" : "Reschedule overdue"}
                  </button>
                )}
              </div>
            )}
            {subjects.length > 0 && (
              <div className="work-filter">
                <Select label="Filter by subject" placeholder="All subjects" value={subject} onChange={setSubject} options={[{ value: "", label: "All subjects" }, ...subjects.map((s) => ({ value: s.id, label: s.name }))]} />
              </div>
            )}
          </div>

          {tasks.loading ? (
            <div className="t work-list" aria-busy="true" aria-label="Loading your work">
              {[3, 2].map((n, g) => (
                <div key={g} className="st" style={{ gap: 4 }}>
                  <Skeleton h={20} w={120} />
                  {Array.from({ length: n }, (_, i) => <Skeleton key={i} h={60} />)}
                </div>
              ))}
            </div>
          ) : groups.length === 0 ? (
            <section className="t work-empty">
              <Empty mood={show === "done" ? "thinking" : "done"} text={show === "done" ? "Nothing finished yet. Tick something off and it shows here." : subject ? "Nothing for this subject. Add homework above, or snap today's diary." : "All clear. Add homework above, or snap today's diary and Pal fills this in."} cta={show !== "done" && !subject ? "Snap today's diary" : undefined} href="/diary" />
            </section>
          ) : (
            <div className="t work-list">
              <p className="sm dm work-swipe-hint">Swipe a row right to tick it off, left to delete.</p>
              {groups.map(([name, list]) => (
                <section key={name} aria-label={name} className="work-group">
                  <h2 className="work-group-h" data-warn={name === "Overdue" || undefined}>{name}<span>{list.length}</span></h2>
                  <div className="st alist" style={{ gap: 4 }}>
                    {list.map((t) =>
                      editing === t.id ? (
                        <EditTask key={t.id} task={t} subjects={subjects} onDone={(patch) => (patch && set(t.id, patch), setEditing(null))} onError={setErr} />
                      ) : (
                        <SwipeRow key={t.id} left={{ label: "Delete", onFire: () => remove(t) }} right={{ label: t.status === "done" ? "Not done" : "Done", onFire: () => toggle(t) }}>
                          <div className="row work-row" data-done={t.status === "done" || undefined}>
                            <button type="button" className="work-check" role="checkbox" aria-checked={t.status === "done"} aria-label={t.status === "done" ? `Mark not done: ${t.title}` : `Mark done: ${t.title}`} onClick={() => toggle(t)}>
                              <StatusMark status={t.status === "done" ? "done" : "pending"} size={22} />
                            </button>
                            <span className="st work-main">
                              <span className={t.status === "done" ? "done" : undefined}>{t.title}</span>
                              <span className="sm dm fx" style={{ gap: 8 }}>
                                {t.subjects && <><span className="dot" style={{ background: t.subjects.color }} />{t.subjects.name}</>}
                                {t.type !== "homework" && <span className="tag">{t.type}</span>}
                                {t.est_minutes ? <span>{fmtMin(t.est_minutes)}</span> : null}
                              </span>
                            </span>
                            <span className="work-due num" data-warn={name === "Overdue" || undefined}>{t.due_date ? nice(t.due_date) : "No date"}</span>
                            <span className="work-actions">
                              <button type="button" className="copy" onClick={() => setEditing(t.id)} aria-label={`Edit ${t.title}`}>Edit</button>
                              <button type="button" className="copy" onClick={() => remove(t)} aria-label={`Delete ${t.title}`}>Delete</button>
                            </span>
                          </div>
                        </SwipeRow>
                      ),
                    )}
                  </div>
                </section>
              ))}
            </div>
          )}
        </section>

        <aside className="st merge" style={{ gap: 12 }}>
          <section className="t">
            <h2>This list</h2>
            <div className="fx" style={{ alignItems: "baseline", gap: 8 }}><span className="big" style={{ fontSize: 34 }}>{pct}%</span><span className="sm dm">done · {doneCount} of {all.length}</span></div>
            <div className="bar"><i style={{ width: `${pct}%`, background: "var(--mint)" }} /></div>
          </section>
          {load.length > 0 && (
            <section className="t" aria-label="Work due per day">
              <h2>Load per day</h2>
              <div className="fx" style={{ gap: 8, alignItems: "flex-end", height: 84, flexWrap: "nowrap" }}>
                {load.map((x) => (
                  <div key={x.d} className="st" style={{ gap: 4, flex: 1, alignItems: "center" }} title={`${x.label}: ${fmtMin(x.min)}`}>
                    <i style={{ display: "block", width: "100%", height: Math.max(6, (60 * x.min) / peak), borderRadius: 6, background: x.min >= 90 ? "var(--orange)" : x.min ? "var(--lav)" : "var(--raised)" }} />
                    <span className="sm dm">{x.label}</span>
                  </div>
                ))}
              </div>
              <span className="sm dm">{heavy ? `${heavy.label} is heavy (${fmtMin(heavy.min)}). Start some of it earlier.` : "No heavy days coming up."}</span>
            </section>
          )}
          <section className="t">
            <div className="fx sp"><h2>Tests coming up</h2><Link href="/exams" className="sm">Manage</Link></div>
            {upcoming.length ? upcoming.map((e) => (
              <Link key={e.id} href={`/exam/${e.id}`} className="row" style={{ color: "var(--text)", minHeight: 48 }}>
                <span className="big" style={{ fontSize: 22, width: 36 }}>{e.daysLeft}</span>
                <span className="st" style={{ gap: 0, flex: 1, minWidth: 0 }}><b className="sm">{e.title}</b><span className="sm dm">{e.daysLeft === 0 ? "today" : e.daysLeft === 1 ? "tomorrow" : `days to go`}</span></span>
              </Link>
            )) : <span className="sm dm">No tests yet. Add one in Planner.</span>}
          </section>
          <p className="sm dm" style={{ padding: "0 4px" }}>Everything from your diary, Tonight and Quick add lands here. Tick to mark done; tick again to mark not done.</p>
        </aside>
      </div>
    </div>
  );
}

function AddTask({ subjects, onAdded }: { subjects: Subj[]; onAdded: () => void }) {
  const [f, setF] = useState({ title: "", subject_id: "", due_date: "", type: "homework" });
  // The tab bar's "Add homework" shortcut lands here as /work#add.
  const title = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const go = () => location.hash === "#add" && title.current?.focus();
    const r = requestAnimationFrame(go);
    window.addEventListener("hashchange", go);
    return () => (cancelAnimationFrame(r), window.removeEventListener("hashchange", go));
  }, []);
  const [busy, setBusy] = useState(false);
  const add = async () => {
    if (!f.title.trim()) return;
    setBusy(true);
    try {
      await api("/api/tasks", { body: { tasks: [{ title: f.title.trim(), type: f.type, subject_id: f.subject_id || null, due_date: f.due_date || null }] } });
      toast.success("Added");
      setF({ ...f, title: "", due_date: "" });
      onAdded();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="t work-add" onSubmit={(e) => (e.preventDefault(), add())} aria-label="Add work">
      <input ref={title} className="in work-add-title" aria-label="What was set" required maxLength={200} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Add homework or a test, e.g. Physics worksheet Q1–6" />
      <MicButton icon label="Say what was set" onText={(t) => setF((x) => ({ ...x, title: `${x.title.trimEnd()} ${t}`.trim().slice(0, 200) }))} />
      {/* Subject, date and type stay tucked away until there's something to add. */}
      <div className="work-add-opts" data-open={f.title.trim() ? "" : undefined} inert={!f.title.trim()}>
        <div style={{ minWidth: 150 }}><Select label="Subject" placeholder="Subject" value={f.subject_id} onChange={(subject_id) => setF({ ...f, subject_id })} options={subjects.map((s) => ({ value: s.id, label: s.name }))} /></div>
        <input className="in" type="date" aria-label="Due date" min="2024-01-01" max="2035-12-31" style={{ width: "auto", minHeight: 44 }} value={f.due_date} onChange={(e) => setF({ ...f, due_date: e.target.value })} />
        <div style={{ minWidth: 130 }}><Select label="Type" value={f.type} onChange={(type) => setF({ ...f, type })} options={[{ value: "homework", label: "Homework" }, { value: "test", label: "Test" }, { value: "project", label: "Project" }, { value: "revision", label: "Revision" }]} /></div>
        <button className="btn pri" style={{ minHeight: 44 }} disabled={busy || !f.title.trim()}>{busy ? "Adding…" : "Add"}</button>
      </div>
    </form>
  );
}

function EditTask({ task, subjects, onDone, onError }: { task: Task; subjects: Subj[]; onDone: (patch?: Partial<Task>) => void; onError: (e: string) => void }) {
  const [f, setF] = useState({ title: task.title, subject_id: task.subject_id ?? "", due_date: task.due_date ?? "" });
  const save = async () => {
    try {
      await api(`/api/tasks/${task.id}`, { method: "PATCH", body: { title: f.title.trim(), subject_id: f.subject_id || null, due_date: f.due_date || null } });
      const s = subjects.find((x) => x.id === f.subject_id);
      onDone({ title: f.title.trim(), subject_id: f.subject_id || null, due_date: f.due_date || null, subjects: s ? { name: s.name, color: s.color } : null });
    } catch (e) {
      onError((e as Error).message);
    }
  };
  return (
    <form className="row" style={{ flexWrap: "wrap", padding: 12, outline: "1px solid var(--mint)" }} onSubmit={(e) => (e.preventDefault(), save())}>
      <input className="in" aria-label="Title" required maxLength={200} style={{ flex: "2 1 200px", minHeight: 44 }} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
      <div style={{ flex: "1 1 140px" }}><Select label="Subject" placeholder="Subject" value={f.subject_id} onChange={(subject_id) => setF({ ...f, subject_id })} options={subjects.map((s) => ({ value: s.id, label: s.name }))} /></div>
      <input className="in" type="date" aria-label="Due date" style={{ flex: "1 1 140px", minHeight: 44, width: "auto" }} value={f.due_date} onChange={(e) => setF({ ...f, due_date: e.target.value })} />
      <button className="btn pri" style={{ minHeight: 44 }}>Save</button>
      <button type="button" className="btn" style={{ minHeight: 44 }} onClick={() => onDone()}>Cancel</button>
    </form>
  );
}
