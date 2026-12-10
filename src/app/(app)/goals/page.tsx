"use client";
import { useState } from "react";
import { api, useApi } from "@/lib/client";
import { ErrorNote, PageHead, Ring, Rows, Segmented } from "@/components/gp/ui";

type Goal = { id: string; title: string; kind: string; target: number; current_value: number; percent: number; completed: boolean };
const KINDS = [
  { value: "tasks", label: "Finish homework", unit: "tasks" },
  { value: "study_minutes", label: "Study time", unit: "minutes" },
  { value: "quiz_score", label: "Quiz score", unit: "%" },
  { value: "custom", label: "Anything else", unit: "times" },
] as const;
const COLORS = ["var(--mint)", "var(--lav)", "var(--orange)", "var(--pink)"];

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
      <PageHead title="Goals" sub="Progress fills in by itself from your homework, focus time and tests.">
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Segmented label="Show" value={tab} onChange={setTab} options={[{ value: "active", label: "Active" }, { value: "done", label: "Done" }]} />
          <button type="button" className="gp-btn gp-primary" aria-expanded={open} onClick={() => setOpen(!open)}>
            New goal
          </button>
        </div>
      </PageHead>
      <ErrorNote>{error || err}</ErrorNote>
      {open && (
        <form className="gp-tile" style={{ display: "flex", gap: 12, alignItems: "flex-end", flexWrap: "wrap" }} onSubmit={(e) => (e.preventDefault(), add())}>
          <label className="gp-label" style={{ flex: "1 1 260px" }}>
            Goal
            <input className="gp-input" required maxLength={120} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Finish all homework this week" />
          </label>
          <label className="gp-label">
            Counts
            <select className="gp-input" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as typeof form.kind })}>
              {KINDS.map((k) => (
                <option key={k.value} value={k.value}>{k.label}</option>
              ))}
            </select>
          </label>
          <label className="gp-label">
            Target ({unit})
            <input type="number" className="gp-input" min={1} max={form.kind === "quiz_score" ? 100 : 100000} value={form.target} onChange={(e) => setForm({ ...form, target: Number(e.target.value) })} style={{ width: 120 }} />
          </label>
          <button className="gp-btn gp-primary">Add goal</button>
        </form>
      )}
      {loading ? (
        <Rows n={3} h={180} />
      ) : goals.length === 0 ? (
        <p className="gp-dim">{tab === "active" ? "No active goals. Add one to start tracking." : "No finished goals yet."}</p>
      ) : (
        <div className="gp-grid gp-in">
          {goals.map((g, i) => (
            <article key={g.id} className="gp-tile gp-stack" style={{ gridColumn: "span 4", gap: 18, justifyContent: "space-between", minHeight: 220 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                <h2 style={{ fontSize: 18, fontWeight: 600, lineHeight: 1.3 }}>{g.title}</h2>
                <Ring percent={g.percent} size={64} stroke={8} color={COLORS[i % COLORS.length]} />
              </div>
              <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 10 }}>
                <div>
                  <span className="gp-big" style={{ fontSize: 56 }}>{g.percent}%</span>
                  <div className="gp-dim" style={{ fontSize: 14, marginTop: 4 }}>
                    {Math.round(g.current_value)} of {g.target}
                  </div>
                </div>
                <button type="button" className="gp-btn" style={{ minHeight: 40, fontSize: 13 }} onClick={() => remove(g.id)} aria-label={`Delete goal: ${g.title}`}>
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
