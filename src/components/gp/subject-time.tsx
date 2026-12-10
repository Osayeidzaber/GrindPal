"use client";
import { useState } from "react";
import { api, fmtMin } from "@/lib/client";
import { ErrorNote, Segmented } from "./ui";

// How the student feels about a subject sets a suggested weekly time: harder subjects get more.
// Not stored: the chosen feeling is read back from the target when it matches a preset.
const FEEL = [
  { value: "love", label: "Love it", minutes: 90 },
  { value: "ok", label: "It's okay", minutes: 150 },
  { value: "hard", label: "Struggling", minutes: 240 },
] as const;
type Feel = (typeof FEEL)[number]["value"];

/** Inline editor for one subject's weekly study target. */
export function SubjectTime({ id, target, onSaved }: { id: string; target: number; onSaved: () => void }) {
  const [min, setMin] = useState(target);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const feel = FEEL.find((f) => f.minutes === min)?.value ?? ("" as Feel);
  const save = async () => {
    setBusy(true);
    setErr("");
    try {
      await api(`/api/subjects/${id}`, { method: "PATCH", body: { weekly_minutes_target: min } });
      onSaved();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not save.");
      setBusy(false);
    }
  };
  const step = (d: number) => setMin((m) => Math.min(3000, Math.max(0, m + d)));
  return (
    <div className="gp-subtime">
      <div className="gp-label">
        How do you feel about it?
        <Segmented label="How you feel about this subject" value={feel} onChange={(v) => setMin(FEEL.find((f) => f.value === v)!.minutes)} options={FEEL.map(({ value, label }) => ({ value, label }))} />
      </div>
      <div className="gp-label">
        Weekly time
        <div className="gp-stepper">
          <button type="button" aria-label="15 minutes less" onClick={() => step(-15)}>−</button>
          <output aria-live="polite">{fmtMin(min)}</output>
          <button type="button" aria-label="15 minutes more" onClick={() => step(15)}>+</button>
        </div>
      </div>
      <ErrorNote>{err}</ErrorNote>
      <button type="button" className="gp-btn gp-primary" disabled={busy || min === target} onClick={save}>
        {busy ? "Saving…" : "Save"}
      </button>
    </div>
  );
}
