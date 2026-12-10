"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, useApi } from "@/lib/client";
import { ErrorNote, PageHead, Rows } from "@/components/gp/ui";
import { applyPrefs } from "@/components/gp/prefs";

type Me = { profile: { nickname: string; study_start: string; large_text: boolean; high_contrast: boolean; reduce_motion: boolean } };
type Prefs = Pick<Me["profile"], "large_text" | "high_contrast" | "reduce_motion">;

const TOGGLES: { key: keyof Prefs; label: string; hint: string }[] = [
  { key: "large_text", label: "Large text", hint: "Makes everything about 15% bigger." },
  { key: "high_contrast", label: "High contrast", hint: "Brighter text and stronger borders." },
  { key: "reduce_motion", label: "Reduce motion", hint: "No sliding between pages; short fades only." },
];

export default function Settings() {
  const { data, error, loading, setData } = useApi<Me>("/api/me");
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState("");
  const router = useRouter();
  const logout = async () => {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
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
      setSaved("Saved.");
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
            <label key={t.key} className="gp-row" style={{ cursor: "pointer" }}>
              <span style={{ flex: 1 }}>
                <b>{t.label}</b>
                <span className="gp-dim" style={{ display: "block", fontSize: 13 }}>{t.hint}</span>
              </span>
              <input type="checkbox" role="switch" className="gp-check" checked={p[t.key]} onChange={(e) => save({ [t.key]: e.target.checked })} />
            </label>
          ))}
        </section>
        <section className="gp-tile gp-stack" style={{ gridColumn: "span 5" }}>
          <h2 className="gp-title">Homework time</h2>
          <p className="gp-dim" style={{ fontSize: 14 }}>Tonight&apos;s plan starts at this time. A fixed start makes it easier to actually begin.</p>
          <label className="gp-label">
            Homework starts at
            <input type="time" className="gp-input" value={p.study_start.slice(0, 5)} onChange={(e) => e.target.value && save({ study_start: e.target.value })} />
          </label>
        </section>
      </div>
      {saved && <span role="status" className="gp-note">{saved}</span>}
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
