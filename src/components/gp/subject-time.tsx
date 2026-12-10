"use client";
import { useState } from "react";
import { api, fmtMin } from "@/lib/client";
import { ErrorNote, Segmented } from "./ui";
import ScrubField from "@/components/rb/ScrubField";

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
  return (
    <div className="gp-subtime">
      <div className="gp-label">
        How do you feel about it?
        <Segmented label="How you feel about this subject" value={feel} onChange={(v) => setMin(FEEL.find((f) => f.value === v)!.minutes)} options={FEEL.map(({ value, label }) => ({ value, label }))} />
      </div>
      <div className="gp-label">
        Weekly time
        <ScrubField label="Weekly" suffix="min" value={min} min={0} max={600} step={15} sensitivity={3} size="md" onChange={setMin} />
        <span className="gp-note">Drag sideways, or tap to type. Now {fmtMin(min)}.</span>
      </div>
      <ErrorNote>{err}</ErrorNote>
      <button type="button" className="gp-btn gp-primary" disabled={busy || min === target} onClick={save}>
        {busy ? "Saving…" : "Save"}
      </button>
    </div>
  );
}
