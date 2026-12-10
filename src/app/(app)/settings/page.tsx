"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { api, useApi } from "@/lib/client";
import { ErrorNote, PageHead, Rows, Segmented } from "@/components/gp/ui";
import { Select } from "@/components/gp/select";
import { COMPANIONS } from "@/lib/game/companions";
import { applyPrefs, clearPrefs } from "@/components/gp/prefs";
import SquishSwitch from "@/components/rb/SquishSwitch";
import { ReminderToggle } from "@/components/gp/reminder";
import { Guardians } from "@/components/gp/guardians";

type Me = { profile: { nickname: string; companion: string; companion_name: string | null; vibe: string; study_start: string; large_text: boolean; high_contrast: boolean; reduce_motion: boolean } };
type Prefs = Pick<Me["profile"], "large_text" | "high_contrast" | "reduce_motion">;

const TOGGLES: { key: keyof Prefs; label: string; hint: string }[] = [
  { key: "large_text", label: "Large text", hint: "Makes everything about 15% bigger." },
  { key: "high_contrast", label: "High contrast", hint: "Brighter text and stronger borders." },
  { key: "reduce_motion", label: "Reduce motion", hint: "No sliding between pages; short fades only." },
];

export default function Settings() {
  const { data, error, loading, setData } = useApi<Me>("/api/me");
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  const logout = async () => {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    clearPrefs();
    router.push("/login");
  };

  const save = async (patch: Partial<Me["profile"]>) => {
    if (!data) return;
    const before = data;
    const next = { profile: { ...data.profile, ...patch } };
    setData(next);
    applyPrefs(next.profile);
    setErr(null);
    try {
      await api("/api/me", { method: "PATCH", body: patch });
      toast.success("Saved");
    } catch (e) {
      setData(before);
      applyPrefs(before.profile);
      setErr((e as Error).message);
    }
  };

  if (loading) return <Rows n={3} />;
  if (!data) return <ErrorNote>{error}</ErrorNote>;
  const p = data.profile;
  return (
    <>
      <PageHead title="Settings" sub="Make GrindPal easier to read and use." />
      <ErrorNote>{err}</ErrorNote>
      <div className="gp-grid">
        <section className="gp-tile gp-stack" style={{ gridColumn: "span 7" }}>
          <h2 className="gp-title">Display</h2>
          {TOGGLES.map((t) => (
            <div key={t.key} className="gp-row">
              <span style={{ flex: 1 }} id={`pref-${t.key}`}>
                <b>{t.label}</b>
                <span className="gp-dim" style={{ display: "block", fontSize: 13 }}>{t.hint}</span>
              </span>
              <SquishSwitch ariaLabel={t.label} checked={p[t.key]} onChange={(v) => save({ [t.key]: v })} trackColor="#3b3a44" trackOnColor="#a6e3d3" thumbColor="#d8d6e0" thumbOnColor="#15101b" />
            </div>
          ))}
        </section>
        <section className="gp-tile gp-stack" style={{ gridColumn: "span 5" }}>
          <h2 className="gp-title">Homework time</h2>
          <p className="gp-dim" style={{ fontSize: 14 }}>Tonight&apos;s plan starts at this time. A fixed start makes it easier to actually begin.</p>
          <label className="gp-label">
            Homework starts at
            <input type="time" className="gp-input" value={p.study_start.slice(0, 5)} onChange={(e) => e.target.value && save({ study_start: e.target.value })} />
          </label>
          <ReminderToggle />
        </section>
      </div>
      <section className="gp-tile gp-stack">
        <h2 className="gp-title">You and your Pal</h2>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
          <label className="gp-label" style={{ flex: "1 1 180px" }}>
            Your nickname
            <input className="gp-input" maxLength={40} defaultValue={p.nickname} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== p.nickname) save({ nickname: v }); }} />
          </label>
          <div className="gp-label" style={{ flex: "1 1 180px" }}>
            Companion
            <Select
              label="Companion"
              value={p.companion}
              onChange={(companion) => save({ companion })}
              options={Object.entries(COMPANIONS).map(([value, c]) => ({ value, label: `${c.name} · ${c.species}` }))}
            />
          </div>
          <label className="gp-label" style={{ flex: "1 1 180px" }}>
            Pal&apos;s name
            <input className="gp-input" maxLength={24} placeholder={COMPANIONS[p.companion as keyof typeof COMPANIONS]?.name} defaultValue={p.companion_name ?? ""} onBlur={(e) => { const v = e.target.value.trim() || null; if (v !== p.companion_name) save({ companion_name: v }); }} />
          </label>
        </div>
        <div className="gp-label">
          How Pal talks
          <Segmented label="How Pal talks" value={p.vibe} onChange={(vibe) => save({ vibe })} options={[{ value: "formal", label: "Formal" }, { value: "fun", label: "Fun" }, { value: "brainrot", label: "Brainrot" }]} />
        </div>
      </section>
      <Guardians />
      <section className="gp-tile" style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
        <span style={{ flex: 1 }}>
          <b>Account</b>
          <span className="gp-dim" style={{ display: "block", fontSize: 13 }}>Logged in as {p.nickname}.</span>
        </span>
        <button type="button" className="gp-btn" onClick={logout}>Log out</button>
      </section>
    </>
  );
}
