"use client";
import Image from "next/image";
import { useEffect, useState } from "react";
import { api, fmtMin, useApi } from "@/lib/client";
import { ErrorNote, Segmented } from "@/components/gp/ui";

type Focus = { open: { id: string; subject_id: string | null; started_at: string } | null; todayMinutes: number; weekMinutes: number; sessions: { id: string; subject_id: string | null; minutes: number; started_at: string }[] };
type Subjects = { subjects: { id: string; name: string; color: string }[] };

const LEN = { focus: 25, short: 5, long: 15 } as const;

export default function FocusPage() {
  const focus = useApi<Focus>("/api/focus");
  const subs = useApi<Subjects>("/api/subjects");
  const [mode, setMode] = useState<keyof typeof LEN>("focus");
  const [subject, setSubject] = useState("");
  const [now, setNow] = useState(0); // set by the ticking effect; Date.now() can't run during prerender
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const open = focus.data?.open ?? null;
  useEffect(() => {
    if (!open) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [open]);

  const total = LEN[mode] * 60;
  const elapsed = open && now ? Math.max(0, Math.floor((now - new Date(open.started_at).getTime()) / 1000)) : 0;
  const left = Math.max(0, total - elapsed);
  const pct = open ? Math.min(100, (100 * elapsed) / total) : 0;
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  const name = (id: string | null) => subs.data?.subjects.find((s) => s.id === id)?.name ?? "General";

  const start = async () => {
    setErr(null);
    setBusy(true);
    try {
      await api("/api/focus", { body: { subjectId: subject || null } });
      setNow(Date.now());
      focus.reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const stop = async () => {
    if (!open) return;
    setBusy(true);
    try {
      await api(`/api/focus/${open.id}/stop`, { method: "POST" });
      focus.reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="gp-grid">
      <section style={{ gridColumn: "span 8", borderRadius: "var(--r)", minHeight: 640, background: "radial-gradient(120% 80% at 50% 0%, oklch(0.42 0.17 315) 0%, oklch(0.28 0.13 305) 45%, oklch(0.18 0.06 300) 100%)", padding: 32, display: "flex", flexDirection: "column", alignItems: "center", gap: 26 }}>
        <div style={{ width: "100%", display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <Segmented label="Timer length" value={mode} onChange={setMode} options={[{ value: "focus", label: "Focus 25" }, { value: "short", label: "Break 5" }, { value: "long", label: "Long 15" }]} />
          <select aria-label="Subject" className="gp-input" style={{ background: "oklch(1 0 0 / .08)", borderColor: "oklch(1 0 0 / .25)", borderRadius: 999 }} value={open ? open.subject_id ?? "" : subject} disabled={!!open} onChange={(e) => setSubject(e.target.value)}>
            <option value="">No subject</option>
            {subs.data?.subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
        <div style={{ width: 340, maxWidth: "80vw", aspectRatio: "1", borderRadius: "50%", background: `conic-gradient(var(--mint) 0 ${pct}%, oklch(1 0 0 / .12) ${pct}% 100%)`, display: "grid", placeItems: "center", marginTop: 12 }}>
          <div style={{ width: "89%", aspectRatio: "1", borderRadius: "50%", background: "oklch(0.2 0.08 305)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8 }}>
            <Image src="/pal/focus.svg" alt="" width={72} height={72} />
            <span className="gp-big" style={{ fontSize: 80 }} role="timer" aria-live="off">
              {mm}:{ss}
            </span>
            <span style={{ color: "oklch(0.9 0.04 310)" }}>{open ? (left === 0 ? "Time's up. Finish to save it." : `Studying ${name(open.subject_id)}`) : "Pick a subject and start"}</span>
          </div>
        </div>
        <ErrorNote>{err || focus.error}</ErrorNote>
        {open ? (
          <button type="button" className="gp-btn gp-primary" style={{ minWidth: 180, minHeight: 56 }} disabled={busy} onClick={stop}>
            {busy ? "Saving…" : "Finish & save"}
          </button>
        ) : (
          <button type="button" className="gp-btn gp-primary" style={{ minWidth: 180, minHeight: 56 }} disabled={busy || focus.loading} onClick={start}>
            Start
          </button>
        )}
        <p style={{ color: "oklch(0.9 0.04 310)", fontSize: 14 }}>The time is kept by the server, so it&apos;s saved even if you close this tab.</p>
      </section>
      <div className="gp-stack" style={{ gridColumn: "span 4", gap: 16 }}>
        <div className="gp-tile gp-solid" style={{ background: "var(--mint)" }}>
          <span className="gp-big" style={{ fontSize: 56 }}>{focus.data ? fmtMin(focus.data.todayMinutes) : "–"}</span>
          <div style={{ fontWeight: 600, marginTop: 6 }}>focused today</div>
        </div>
        <div className="gp-tile gp-solid" style={{ background: "var(--lav)" }}>
          <span className="gp-big" style={{ fontSize: 56 }}>{focus.data ? fmtMin(focus.data.weekMinutes) : "–"}</span>
          <div style={{ fontWeight: 600, marginTop: 6 }}>this week</div>
        </div>
        <div className="gp-tile gp-stack">
          <h2 className="gp-title">Recent sessions</h2>
          {(focus.data?.sessions ?? []).slice(0, 5).map((s) => (
            <div key={s.id} className="gp-row" style={{ justifyContent: "space-between", minHeight: 48 }}>
              <span>{name(s.subject_id)}</span>
              <b>{s.minutes} min</b>
            </div>
          ))}
          {focus.data && focus.data.sessions.length === 0 && <p className="gp-dim">Your sessions will show here.</p>}
        </div>
      </div>
    </div>
  );
}
