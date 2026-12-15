"use client";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { api, fmtMin, useApi } from "@/lib/client";
import { smoothWeek, weekLoad, type BTask } from "@/lib/balance";
import { Segmented } from "./ui";

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const wd = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString("en", { weekday: "short" });
const spring = { type: "spring", stiffness: 360, damping: 32 } as const;

/**
 * Planner: homework minutes per evening for the next 7 nights, crunch nights flagged, and "Smooth my week",
 * which moves work earlier so no night goes over your limit. Rules only, no AI. You see every move first.
 */
export function WeekLoad({ onChanged }: { onChanged?: () => void }) {
  const tasks = useApi<{ tasks: BTask[] }>("/api/tasks?status=open");
  // shortcut: kept per device in localStorage; move to the profile if it should follow the student across devices.
  const [cap, setCap] = useState<"60" | "90" | "120">(() => {
    try { const v = localStorage.getItem("gp_night_cap"); if (v === "60" || v === "90" || v === "120") return v; } catch {}
    return "90";
  }); // the component renders nothing until tasks load, so the server/client first render can't mismatch
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);

  const today = tasks.data ? iso(new Date()) : null;
  const plan = useMemo(() => (tasks.data && today ? smoothWeek(tasks.data.tasks, today, Number(cap)) : null), [tasks.data, today, cap]);
  if (!plan || !today) return null;
  const shown = preview ? plan.after : plan.before;
  const max = Math.max(Number(cap) + 30, ...plan.before.map((n) => n.minutes));
  const crunch = plan.before.filter((n) => n.minutes > Number(cap)).length;

  const apply = async () => {
    setBusy(true);
    try {
      await Promise.all(plan.moves.map((m) => api(`/api/tasks/${m.id}`, { method: "PATCH", body: { planned_for: m.to } })));
      toast.success(`Moved ${plan.moves.length} task${plan.moves.length === 1 ? "" : "s"}. Your week is smoother.`);
      setPreview(false);
      tasks.reload();
      onChanged?.();
    } catch (e) {
      toast.error((e as Error).message);
      tasks.reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="gp-tile wl" aria-labelledby="wl-h">
      <div className="wl-head">
        <div>
          <h2 id="wl-h" className="gp-title">Your week of homework</h2>
          <p className="gp-dim wl-sub">
            <span className="wl-key" aria-hidden /> dashed line = your nightly limit
            {crunch ? <> · <span style={{ color: "var(--orange)" }}>orange</span> = {crunch} night{crunch > 1 ? "s" : ""} over your limit</> : weekLoad(tasks.data!.tasks, today).some((n) => n.minutes) ? " · every night is under your limit." : " · nothing planned this week yet."}
          </p>
        </div>
        <Segmented label="Nightly limit" value={cap} onChange={(v) => { setCap(v); setPreview(false); try { localStorage.setItem("gp_night_cap", v); } catch {} }} options={[{ value: "60", label: "1h" }, { value: "90", label: "1½h" }, { value: "120", label: "2h" }]} />
      </div>

      <div className="wl-bars" role="img" aria-label={shown.map((n) => `${wd(n.date)} ${n.minutes} minutes`).join(", ")}>
        {shown.map((n) => {
          const over = n.minutes > Number(cap);
          return (
            <div key={n.date} className="wl-col">
              <div className="wl-track">
                <span className="wl-cap" style={{ bottom: `${(100 * Number(cap)) / max}%` }} aria-hidden />
                {n.minutes > 0 && <span className="wl-min">{fmtMin(n.minutes)}</span>}
                <motion.i data-over={over || undefined} data-today={n.date === today || undefined}
                  animate={{ height: `${Math.max(n.minutes ? 6 : 0, (100 * n.minutes) / max)}%` }} transition={spring} />
              </div>
              <span className="wl-day">{n.date === today ? "Tonight" : wd(n.date)}</span>
            </div>
          );
        })}
      </div>

      {plan.moves.length > 0 && (
        <div className="wl-actions">
          {!preview ? (
            <button type="button" className="gp-btn gp-primary" onClick={() => setPreview(true)}>Smooth my week</button>
          ) : (
            <>
              <button type="button" className="gp-btn gp-primary" disabled={busy} onClick={apply}>{busy ? "Moving…" : `Move ${plan.moves.length} task${plan.moves.length > 1 ? "s" : ""}`}</button>
              <button type="button" className="gp-btn" onClick={() => setPreview(false)}>Cancel</button>
            </>
          )}
        </div>
      )}
      <AnimatePresence>
        {preview && (
          <motion.ul className="wl-moves" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={spring}>
            {plan.moves.map((m) => (
              <li key={m.id}><b>{m.title}</b><span className="gp-dim">{wd(m.from)} → <strong>{m.to === today ? "Tonight" : wd(m.to)}</strong> · {fmtMin(m.minutes)}</span></li>
            ))}
            <li className="gp-note">Work only moves earlier, so nothing ends up late. Due dates don&apos;t change.</li>
          </motion.ul>
        )}
      </AnimatePresence>
      {crunch > 0 && plan.moves.length === 0 && <p className="gp-note">There&apos;s no earlier night with room. Try a higher limit, or start tonight.</p>}
    </section>
  );
}
