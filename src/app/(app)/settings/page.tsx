"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { api, useApi } from "@/lib/client";
import { ErrorNote, Rows, Segmented } from "@/components/gp/ui";
import { Select } from "@/components/gp/select";
import { CURRICULA } from "@/lib/curriculum";
import { COMPANIONS } from "@/lib/game/companions";
import { applyPrefs, clearPrefs } from "@/components/gp/prefs";
import SquishSwitch from "@/components/rb/SquishSwitch";
import { ReminderToggle } from "@/components/gp/reminder";
import { Guardians } from "@/components/gp/guardians";
import { ExamsSection } from "@/components/gp/exams";
import { Avatar, AVATAR_COLOURS, AVATAR_MOODS, parseAvatar } from "@/components/gp/avatar";
import Link from "next/link";

type Me = { profile: { nickname: string; avatar: string | null; curriculum?: string | null; companion: string; companion_name: string | null; vibe: string; study_start: string; large_text: boolean; high_contrast: boolean; reduce_motion: boolean } };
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
    <div className="st" style={{ gap: 14 }}>
      <div className="head">
        <div className="st" style={{ gap: 4 }}>
          <h1 className="ta"><span>Settings</span></h1>
          <span className="dm">Make GrindPal easier to read and use.</span>
        </div>
      </div>
      <ErrorNote>{err}</ErrorNote>
      <div className="gp-grid">
        <section className="t" style={{ gridColumn: "span 7" }}>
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
        <section className="t" style={{ gridColumn: "span 5" }}>
          <h2 className="gp-title">Homework time</h2>
          <p className="gp-dim" style={{ fontSize: 14 }}>Tonight&apos;s plan starts at this time. A fixed start makes it easier to actually begin.</p>
          <label className="gp-label">
            Homework starts at
            <input type="time" className="gp-input" value={p.study_start.slice(0, 5)} onChange={(e) => e.target.value && save({ study_start: e.target.value })} />
          </label>
          <ReminderToggle />
        </section>
      </div>
      <div className="gp-grid">
      <section className="t" style={{ gridColumn: "span 7" }}>
        <h2 className="gp-title">You and your Pal</h2>
        <AvatarPicker value={p.avatar} name={p.nickname} onPick={(avatar) => save({ avatar })} />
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
          <div className="gp-label" style={{ flex: "1 1 180px" }}>
            Curriculum
            <Select
              label="Curriculum"
              placeholder="Not set"
              value={p.curriculum ?? ""}
              onChange={(curriculum) => save({ curriculum: curriculum || null })}
              options={CURRICULA.map((c) => ({ value: c.id, label: c.name }))}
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
      <div style={{ gridColumn: "span 5" }}><Guardians /></div>
      </div>
      <SettingsExtras />
      <section className="t" style={{ flexDirection: "row", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
        <span style={{ flex: 1 }}>
          <b>Account</b>
          <span className="gp-dim" style={{ display: "block", fontSize: 13 }}>Logged in as {p.nickname}.</span>
        </span>
        <button type="button" className="gp-btn" onClick={logout}>Log out</button>
      </section>
    </div>
  );
}

/** The useful rest of Settings: exams, timetable, tour, password, your data, and deleting the account. */
function SettingsExtras() {
  const subs = useApi<{ subjects: { id: string; name: string; color: string }[] }>("/api/subjects");
  const router = useRouter();
  const [pw, setPw] = useState("");
  const [del, setDel] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const run = async (k: string, fn: () => Promise<void>) => {
    setBusy(k);
    setErr(null);
    try {
      await fn();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  return (
    <>
      <ErrorNote>{err}</ErrorNote>
      <section className="t" id="exams">
        <ExamsSection subjects={subs.data?.subjects ?? []} />
      </section>
      <div className="gp-grid">
        <section className="t" style={{ gridColumn: "span 4" }}>
          <h2 className="gp-title">Timetable and subjects</h2>
          <p className="sm dm">New term or a changed routine? Rescan it, or edit subjects one by one.</p>
          <div className="fx" style={{ marginTop: "auto" }}>
            <Link href="/setup" className="gp-btn">Rescan timetable</Link>
            <Link href="/subjects" className="gp-btn">Edit subjects</Link>
          </div>
        </section>
        <section className="t" style={{ gridColumn: "span 4" }}>
          <h2 className="gp-title">The tour</h2>
          <p className="sm dm">A quick walk through every feature: diary, tonight, focus, breaks, study, exams and rewards.</p>
          <button type="button" className="gp-btn" style={{ marginTop: "auto" }} onClick={() => { try { localStorage.removeItem("gp_tour_done"); localStorage.setItem("gp_tour_step", "0"); } catch {} router.push("/dashboard?tour=1"); }}>Show the tour again</button>
        </section>
        <section className="t" style={{ gridColumn: "span 4" }}>
          <h2 className="gp-title">Your data</h2>
          <p className="sm dm">Everything you&apos;ve added (homework, notes, cards, marks, focus time) as one file.</p>
          <a href="/api/me/export" className="gp-btn" style={{ marginTop: "auto" }} download>Download my data</a>
        </section>
        <form className="t" style={{ gridColumn: "span 6" }} onSubmit={(e) => (e.preventDefault(), run("pw", async () => { await api("/api/auth/password", { body: { password: pw } }); setPw(""); toast.success("Password changed"); }))}>
          <h2 className="gp-title">Change password</h2>
          <input className="gp-input" type="password" autoComplete="new-password" aria-label="New password" placeholder="New password (8+ characters)" minLength={8} maxLength={72} value={pw} onChange={(e) => setPw(e.target.value)} />
          <button className="gp-btn gp-primary" style={{ alignSelf: "flex-start" }} disabled={busy !== null || pw.length < 8}>{busy === "pw" ? "Saving…" : "Change password"}</button>
        </form>
        <form className="t" style={{ gridColumn: "span 6", borderColor: "oklch(0.72 0.17 25 / .4)" }} onSubmit={(e) => (e.preventDefault(), run("del", async () => { await api("/api/me", { method: "DELETE", body: { confirm: "DELETE" } }); clearPrefs(); router.replace("/"); }))}>
          <h2 className="gp-title" style={{ color: "var(--danger)" }}>Delete my account</h2>
          <p className="sm dm">Removes your account and everything in it, for good. Linked parents and friends lose access. Type DELETE to confirm.</p>
          <div className="fx" style={{ flexWrap: "nowrap" }}>
            <input className="gp-input" aria-label="Type DELETE to confirm" placeholder="DELETE" value={del} onChange={(e) => setDel(e.target.value)} style={{ flex: 1 }} />
            <button className="gp-btn" style={{ borderColor: "var(--danger)", color: "var(--danger)" }} disabled={busy !== null || del !== "DELETE"}>{busy === "del" ? "Deleting…" : "Delete"}</button>
          </div>
        </form>
      </div>
    </>
  );
}

/** Profile picture: Pal in a mood, on a colour. Never a photo (hackathon guide: no photos of students). */
function AvatarPicker({ value, name, onPick }: { value: string | null; name: string; onPick: (v: string | null) => void }) {
  const cur = parseAvatar(value);
  const mood = cur?.mood ?? "grind";
  const colour = cur?.colour ?? "mint";
  return (
    <div className="st" style={{ gap: 10 }}>
      <div className="fx" style={{ gap: 14 }}>
        <Avatar value={value} name={name} size={72} />
        <div className="st" style={{ gap: 2 }}>
          <b>Profile picture</b>
          <span className="sm dm">Pick Pal&apos;s mood and a colour. No photos, so nobody can see your face.</span>
          {value && <button type="button" className="copy" style={{ alignSelf: "flex-start", marginTop: 4 }} onClick={() => onPick(null)}>Use my initial instead</button>}
        </div>
      </div>
      <div className="av-grid" role="radiogroup" aria-label="Pal's mood">
        {AVATAR_MOODS.map((m) => (
          <button key={m} type="button" role="radio" aria-checked={!!cur && mood === m} aria-label={m} className="av-opt" onClick={() => onPick(`${m}:${colour}`)}>
            <Avatar value={`${m}:${colour}`} size={48} />
          </button>
        ))}
      </div>
      <div className="fx" style={{ gap: 8 }} role="radiogroup" aria-label="Colour">
        {Object.entries(AVATAR_COLOURS).map(([k, c]) => (
          <button key={k} type="button" role="radio" aria-checked={!!cur && colour === k} aria-label={`Colour ${k}`} className="av-swatch" style={{ background: c }} onClick={() => onPick(`${mood}:${k}`)} />
        ))}
      </div>
    </div>
  );
}
