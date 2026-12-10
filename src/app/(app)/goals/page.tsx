"use client";
import { useState } from "react";
import { api, useApi } from "@/lib/client";
import { CountUp } from "@/components/gp/motion";
import { ErrorNote, PageHead, Ring, Rows, Segmented, Swap } from "@/components/gp/ui";
import { Select } from "@/components/gp/select";
import { ExpandableScreen } from "@/components/cult/expandable-screen";

type Goal = { id: string; title: string; kind: string; target: number; current_value: number; percent: number; completed: boolean };
const KINDS = [
  { value: "tasks", label: "Finish homework", unit: "tasks" },
  { value: "study_minutes", label: "Study time", unit: "minutes" },
  { value: "quiz_score", label: "Quiz score", unit: "%" },
  { value: "custom", label: "Anything else", unit: "times" },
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

  return (
    <>
      <PageHead title="Goals" sub="Progress fills in by itself.">
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Segmented label="Show" value={tab} onChange={setTab} options={[{ value: "active", label: "Active" }, { value: "done", label: "Done" }]} />
          <button type="button" className="gp-btn gp-primary" aria-expanded={open} onClick={() => setOpen(!open)}>
            New goal
          </button>
        </div>
      </PageHead>
      <ErrorNote>{error || err}</ErrorNote>
      {open && (
        <form className="gp-tile gp-reveal" style={{ display: "flex", gap: 12, alignItems: "flex-end", flexWrap: "wrap" }} onSubmit={(e) => (e.preventDefault(), add())}>
          <label className="gp-label" style={{ flex: "1 1 260px" }}>
            Goal
            <input className="gp-input" required maxLength={120} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Finish all homework this week" />
          </label>
          <div className="gp-label">
            Counts
            <Select label="Counts" value={form.kind} onChange={(kind) => setForm({ ...form, kind })} options={KINDS} />
          </div>
          <label className="gp-label">
            Target ({unit})
            <input type="number" className="gp-input" min={1} max={form.kind === "quiz_score" ? 100 : 100000} value={form.target} onChange={(e) => setForm({ ...form, target: Number(e.target.value) })} style={{ width: 120 }} />
          </label>
          <button className="gp-btn gp-primary">Add goal</button>
        </form>
      )}
      <Swap k={tab}>{loading ? (
        <Rows n={3} h={72} />
      ) : goals.length === 0 ? (
        <p className="gp-dim">{tab === "active" ? "No active goals. Add one to start tracking." : "No finished goals yet."}</p>
      ) : (
        <div className="gp-list">
          {goals.map((g) => (
            <div key={g.id} style={{ paddingTop: 14, paddingBottom: 14 }}>
              <Ring percent={g.percent} size={44} stroke={5} color="var(--mint)" />
              <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
                <b>{g.title}</b>
                <span className="gp-sub">{Math.round(g.current_value)} of {g.target} · <CountUp value={g.percent} />%</span>
              </span>
              <GoalEdit goal={g} onSaved={reload} />
              <button type="button" className="gp-btn" style={{ minHeight: 44, fontSize: 13 }} onClick={() => remove(g.id)} aria-label={`Delete goal: ${g.title}`}>
                Delete
              </button>
            </div>
          ))}
        </div>
      )}</Swap>
    </>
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
      <form className="gp-stack" style={{ gap: 14 }} onSubmit={save}>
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
