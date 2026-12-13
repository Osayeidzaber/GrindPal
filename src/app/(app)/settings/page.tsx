"use client";
import { ShapedForYou, usePersona } from "@/components/gp/shaped";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api, useApi } from "@/lib/client";
import { ErrorNote, Segmented, Skeleton } from "@/components/gp/ui";
import { HoldButton } from "@/components/gp/hold";
import { Select } from "@/components/gp/select";
import { CURRICULA } from "@/lib/curriculum";
import { COMPANIONS } from "@/lib/game/companions";
import { applyPrefs, clearPrefs } from "@/components/gp/prefs";
import SquishSwitch from "@/components/rb/SquishSwitch";
import { ReminderToggle } from "@/components/gp/reminder";
import { Guardians } from "@/components/gp/guardians";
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

  if (loading)
    return (
      <div className="st" style={{ gap: 16 }} aria-busy="true" aria-label="Loading settings">
        <Skeleton h={64} w={280} />
        <div className="gp-grid"><div style={{ gridColumn: "span 7" }}><Skeleton h={260} /></div><div style={{ gridColumn: "span 5" }}><Skeleton h={260} /></div></div>
        <div className="gp-grid"><div style={{ gridColumn: "span 7" }}><Skeleton h={320} /></div><div style={{ gridColumn: "span 5" }}><Skeleton h={320} /></div></div>
      </div>
    );
  if (!data) return <ErrorNote>{error}</ErrorNote>;
  const p = data.profile;
  return (
    <div className="st" style={{ gap: 16 }}>
      <div className="head">
        <div className="st" style={{ gap: 4 }}>
          <h1 className="ta"><span>Settings</span></h1>
          <span className="dm">Make GrindPal easier to read and use. Changes save as you make them.</span>
        </div>
      </div>
      <nav className="seg st-index" aria-label="Settings sections">
        {[["display", "Display"], ["homework", "Homework time"], ["pal", "You and Pal"], ["more", "Account and data"]].map(([id, l]) => (
          <a key={id} href={`#${id === "exams" ? id : `s-${id}`}`} onClick={() => { if (id === "more") (document.getElementById("s-more") as HTMLDetailsElement | null)?.setAttribute("open", ""); }}>{l}</a>
        ))}
      </nav>
      <ErrorNote>{err}</ErrorNote>
      <div className="gp-grid">
        <section className="t" style={{ gridColumn: "span 7" }}>
          <h2 className="gp-title" id="s-display">Display</h2>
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
          <h2 className="gp-title" id="s-homework">Homework time</h2>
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
        <h2 className="gp-title" id="s-pal">You and your Pal</h2>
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
  const router = useRouter();
  const [pw, setPw] = useState("");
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
      <PalTipsRow />
      <ShapedSection />
      <details className="set-more" id="s-more">
        <summary><span><b>Account, data and the tour</b><span className="sm dm">Timetable, password, download or delete your data</span></span></summary>
      <div className="gp-grid merge">
        <section className="t" style={{ gridColumn: "span 4" }}>
          <h2 className="gp-title" id="s-timetable">Timetable and subjects</h2>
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
          <h2 className="gp-title" id="s-data">Your data</h2>
          <p className="sm dm">Everything you&apos;ve added (homework, notes, cards, marks, focus time) as one file.</p>
          <a href="/api/me/export" className="gp-btn" style={{ marginTop: "auto" }} download>Download my data</a>
        </section>
        <form className="t" style={{ gridColumn: "span 6" }} onSubmit={(e) => (e.preventDefault(), run("pw", async () => { await api("/api/auth/password", { body: { password: pw } }); setPw(""); toast.success("Password changed"); }))}>
          <h2 className="gp-title" id="s-account">Change password</h2>
          <label className="gp-label">
            New password
            <input className="gp-input" type="password" autoComplete="new-password" minLength={8} maxLength={72} value={pw} onChange={(e) => setPw(e.target.value)} />
          </label>
          <span className="gp-rule" data-ok={pw.length >= 8 || undefined}>{pw.length >= 8 ? "✓" : "·"} At least 8 characters{pw && pw.length < 8 ? ` (${8 - pw.length} to go)` : ""}</span>
          <button className="gp-btn gp-primary set-save" style={{ alignSelf: "flex-start" }} disabled={busy !== null || pw.length < 8} title={pw.length < 8 ? "Type a new password of at least 8 characters first" : undefined}>{busy === "pw" ? "Saving…" : "Change password"}</button>
        </form>
        <section className="t" style={{ gridColumn: "span 6" }}>
          <h2 className="gp-title">Delete my account</h2>
          <p className="sm dm">Removes your account and everything in it, for good. Linked parents and friends lose access.</p>
          <div className="fx" style={{ marginTop: "auto" }}>
            <HoldButton disabled={busy !== null} hint="Hold for about a second" onConfirm={() => run("del", async () => { await api("/api/me", { method: "DELETE", body: { confirm: "DELETE" } }); clearPrefs(); router.replace("/"); })}>{busy === "del" ? "Deleting…" : "Delete my account"}</HoldButton>
          </div>
        </section>
      </div>
      </details>
    </>
  );
}

/** Profile picture: Pal in a mood, on a colour. Never a photo (hackathon guide: no photos of students). */
function AvatarPicker({ value, name, onPick }: { value: string | null; name: string; onPick: (v: string | null) => void }) {
  const cur = parseAvatar(value);
  const mood = cur?.mood ?? "grind";
  const colour = cur?.colour ?? "mint";
  return (
    <div className="st" style={{ gap: 12 }}>
      <div className="fx" style={{ gap: 16 }}>
        <Avatar value={value} name={name} size={72} />
        <div className="st" style={{ gap: 4 }}>
          <b>Profile picture</b>
          <span className="sm dm">Pick Pal&apos;s mood and a colour. No photos, so nobody can see your face.</span>
          {value && <button type="button" className="copy" style={{ alignSelf: "flex-start", marginTop: 4 }} onClick={() => onPick(null)}>Use my initial instead</button>}
        </div>
      </div>
      <div className="av-grid" role="radiogroup" aria-label="Pal's mood">
        {AVATAR_MOODS.map((m) => (
          <button key={m} type="button" role="radio" aria-checked={!!cur && mood === m} aria-label={`Pal ${m}`.replace(/ (\w)/, (_, c) => ` ${c.toUpperCase()}`)} className="av-opt" onClick={() => onPick(`${m}:${colour}`)}>
            <Avatar value={`${m}:${colour}`} size={48} />
          </button>
        ))}
      </div>
      <div className="fx" style={{ gap: 8 }} role="radiogroup" aria-label="Colour">
        {Object.entries(AVATAR_COLOURS).map(([k, c]) => (
          <button key={k} type="button" role="radio" aria-checked={!!cur && colour === k} aria-label={({ mint: "Mint", lav: "Lavender", pink: "Pink", orange: "Orange", sky: "Sky blue", lime: "Lime" } as Record<string, string>)[k] ?? k} className="av-swatch" style={{ background: c }} onClick={() => onPick(`${mood}:${k}`)} />
        ))}
      </div>
    </div>
  );
}

/** The personal rules shaping the app (exam mode, catch-up…). Lived on Today; moved here to keep Today about tonight. */
function ShapedSection() {
  const persona = usePersona();
  if (!persona.data?.rules.length) return null;
  return <section className="t" id="s-shaped"><ShapedForYou rules={persona.data.rules} /></section>;
}

/** Pal's walking tips (src/components/gp/pal-walker.tsx): on by default; "Hide tips" on the bubble turns them off. */
function PalTipsRow() {
  const [on, setOn] = useState(true);
  useEffect(() => { const t = setTimeout(() => setOn(localStorage.getItem("gp_pal_tips") !== "off"), 0); return () => clearTimeout(t); }, []);
  const flip = () => {
    const next = !on;
    localStorage.setItem("gp_pal_tips", next ? "on" : "off");
    window.dispatchEvent(new Event("gp-pal-tips"));
    setOn(next);
  };
  return (
    <section className="t" style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
      <span className="st" style={{ flex: 1, gap: 2 }}><b>Pal&apos;s tips</b><span className="sm dm">Pal sits in the bottom corner and shares a short study tip now and then (a few a day at most). Tap Pal any time for one.</span></span>
      <button type="button" className={on ? "btn" : "btn pri"} aria-pressed={on} onClick={flip}>{on ? "Turn off" : "Turn on"}</button>
    </section>
  );
}
