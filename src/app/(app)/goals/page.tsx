"use client";
import { Empty } from "@/components/gp/empty";
import { useState } from "react";
import { api, useApi } from "@/lib/client";
import { CountUp } from "@/components/gp/motion";
import { ErrorNote, Ring, Segmented, Skeleton, Swap } from "@/components/gp/ui";
import { Pal } from "@/components/gp/pal";
import { ExpandableScreen } from "@/components/cult/expandable-screen";

type Goal = { id: string; title: string; kind: string; target: number; current_value: number; percent: number; completed: boolean };
const KINDS = [
  { value: "tasks", label: "Finish homework", tab: "Homework", unit: "tasks" },
  { value: "study_minutes", label: "Study time", tab: "Study time", unit: "minutes" },
  { value: "quiz_score", label: "Quiz score", tab: "Quiz score", unit: "%" },
  { value: "custom", label: "Anything else", tab: "Other", unit: "times" },
] as const;

export default function Goals() {
  const { data, error, loading, setData, reload } = useApi<{ goals: Goal[] }>("/api/goals");
  const [tab, setTab] = useState<"active" | "done">("active");
  const [form, setForm] = useState({ title: "", kind: "tasks" as (typeof KINDS)[number]["value"], target: 10 });
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const add = async () => {
    setErr(null);
    try {
      await api("/api/goals", { body: form });
      setForm({ ...form, title: "" });
      setOpen(false);
      reload();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const remove = async (id: string) => {
    if (!data) return;
    const before = data;
    setData({ goals: data.goals.filter((g) => g.id !== id) });
    try {
      await api(`/api/goals/${id}`, { method: "DELETE" });
    } catch (e) {
      setData(before);
      setErr((e as Error).message);
    }
  };

  const goals = (data?.goals ?? []).filter((g) => (tab === "done" ? g.completed : !g.completed));
  const unit = KINDS.find((k) => k.value === form.kind)!.unit;

  const all = data?.goals ?? [];
  const finished = all.filter((g) => g.completed);
  const kindLabel = (k: string) => KINDS.find((x) => x.value === k)?.label ?? "Goal";
  const color = (p: number) => (p >= 100 ? "var(--mint)" : p >= 50 ? "var(--lav)" : "var(--orange)");

  return (
    <div className="st" style={{ gap: 16 }}>
      <div className="head">
        <div className="st" style={{ gap: 4 }}>
          <h1 className="ta"><span>Goals</span></h1>
          <span className="dm">{data ? `${all.length - finished.length} active · progress fills in by itself` : "Progress fills in by itself"}</span>
        </div>
        <div className="fx">
          <Segmented label="Show" value={tab} onChange={setTab} options={[{ value: "active", label: "Active" }, { value: "done", label: "Finished" }]} />
          <button type="button" className="btn" aria-expanded={open || !all.length} aria-controls="new-goal" onClick={() => setOpen(!open)}>{open ? "Close" : "New goal"}</button>
        </div>
      </div>
      <ErrorNote>{error || err}</ErrorNote>

      <Swap k={tab}>{loading ? (
        <div className="g" aria-busy="true" aria-label="Loading goals">{[0, 1].map((i) => <div key={i} className="c6"><Skeleton h={160} /></div>)}</div>
      ) : goals.length === 0 ? (
        <section className="t">
          <Empty mood={tab === "active" ? "grind" : "sleepy"} text={tab === "active" ? "No active goals. Set one: it tracks itself from your homework, focus time and quizzes." : "No finished goals yet. Finish one and it lands here."} />
        </section>
      ) : (
        <div className="g a">
          {goals.map((g) => (
            <section key={g.id} className={`${goals.length === 1 ? "c12" : goals.length % 3 === 0 ? "c4" : "c6"} t spot`}>
              <div className="fx sp">
                <span className="tag">{kindLabel(g.kind)}</span>
                <span className="fx" style={{ gap: 4 }}>
                  <GoalEdit goal={g} onSaved={reload} />
                  <button type="button" className="copy" onClick={() => remove(g.id)} aria-label={`Delete goal: ${g.title}`}>Delete</button>
                </span>
              </div>
              <h2 style={{ fontSize: 20 }}>{g.title}</h2>
              <div className="fx" style={{ gap: 16 }}>
                <Ring percent={g.percent} size={84} stroke={10} color={color(g.percent)} />
                <div className="st" style={{ gap: 4 }}>
                  <span className="big roll" style={{ fontSize: 28 }}><CountUp value={g.percent} />%</span>
                  <span className="sm dm" style={{ fontVariantNumeric: "tabular-nums" }}>{Math.round(g.current_value)} of {g.target} {KINDS.find((k) => k.value === g.kind)?.unit}</span>
                </div>
              </div>
              <span className="sm" style={{ color: g.percent >= 100 ? "var(--mint)" : "var(--dim)" }}>{g.percent >= 100 ? "Reached. Keep it or finish the goal." : g.completed ? "Finished." : "Counting by itself as you study."}</span>
            </section>
          ))}
        </div>
      )}</Swap>

      <div className="g a">
        {(open || (!loading && !all.length)) && <form id="new-goal" className="c7 t gp-reveal" onSubmit={(e) => (e.preventDefault(), add())}>
          <h2>New goal</h2>
          <Segmented label="Counts" value={form.kind} onChange={(kind) => setForm({ ...form, kind })} options={KINDS.map((k) => ({ value: k.value, label: k.tab }))} />
          <div className="g" style={{ gap: 12, alignItems: "end" }}>
            <label className="c8 lb st" style={{ gap: 4 }}>Goal<input className="in" required maxLength={120} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Finish all homework this week" /></label>
            <label className="c4 lb st" style={{ gap: 4 }}>Target ({unit})<input type="number" className="in" min={1} max={form.kind === "quiz_score" ? 100 : 100000} value={form.target} onChange={(e) => setForm({ ...form, target: Number(e.target.value) })} /></label>
          </div>
          <div className="fx"><button className="btn pri" disabled={form.title.trim().length < 3 || !(Number(form.target) >= 1)} title={form.title.trim().length < 3 ? "Name your goal first" : !(Number(form.target) >= 1) ? "Set a target of 1 or more" : undefined}>Create goal</button><span className="sm dm">Progress fills in from what you already do.</span></div>
        </form>}
        <section className={`${open || (!loading && !all.length) ? "c5" : "c12"} t`}>
          <div className="fx sp"><h2>Finished</h2><span className="sm dm">{finished.length} so far</span></div>
          <div className="g" style={{ gap: 8 }}>
            {finished.slice(0, 6).map((g) => (
              <div key={g.id} className="c6 tex"><Pal state="done" size={40} /><b className="sm">{g.title}</b><span className="sm dm">{Math.round(g.current_value)} of {g.target}</span></div>
            ))}
          </div>
          {!finished.length && <span className="sm dm">Your finished goals collect here.</span>}
        </section>
      </div>
    </div>
  );
}

/** Edit a goal's name and target in the Cult UI expandable screen. */
function GoalEdit({ goal, onSaved }: { goal: Goal; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(goal.title);
  const [target, setTarget] = useState(goal.target);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const unit = KINDS.find((k) => k.value === goal.kind)?.unit ?? "";
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await api(`/api/goals/${goal.id}`, { method: "PATCH", body: { title: title.trim(), target } });
      setOpen(false);
      onSaved();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <ExpandableScreen open={open} onOpenChange={setOpen} title="Edit goal" trigger={<span style={{ fontSize: 13 }}>Edit</span>}>
      <form className="gp-stack" style={{ gap: 16 }} onSubmit={save}>
        <label className="gp-label">Goal<input className="gp-input" required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <label className="gp-label">Target ({unit})<input type="number" className="gp-input" min={1} max={goal.kind === "quiz_score" ? 100 : 100000} value={target} onChange={(e) => setTarget(Number(e.target.value))} /></label>
        <p className="gp-sub">Progress so far: {Math.round(goal.current_value)} {unit}. It keeps counting by itself.</p>
        <ErrorNote>{err}</ErrorNote>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button type="button" className="gp-btn" onClick={() => setOpen(false)}>Cancel</button>
          <button className="gp-btn gp-primary" disabled={busy}>{busy ? "Saving…" : "Save goal"}</button>
        </div>
      </form>
    </ExpandableScreen>
  );
}
