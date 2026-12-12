"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { ErrorNote } from "./ui";

export function ResetForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async () => {
    setErr(null);
    if (password !== confirm) return setErr("The two passwords don't match.");
    setBusy(true);
    try {
      await api("/api/auth/reset", { body: { password } });
      const me = await api<{ profile: { role: string; onboarded: boolean } }>("/api/me").catch(() => null);
      const home = !me ? "/login" : me.profile.role !== "student" ? "/family" : !me.profile.onboarded ? "/setup" : "/dashboard";
      router.push(home);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="gp-stack" style={{ width: "100%", maxWidth: 420, gap: 20 }} onSubmit={(e) => (e.preventDefault(), submit())}>
      <h1 className="ta"><span>Pick </span><span>a </span><span>new </span><span>password</span></h1>
      <p className="gp-dim">Pick something at least 8 characters long that you don&apos;t use anywhere else.</p>
      <ErrorNote>{err}</ErrorNote>
      <label className="au-float">
        <input className="gp-input" placeholder=" " type="password" required minLength={8} maxLength={72} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <span className="au-float-l">New password</span>
      </label>
      <label className="au-float">
        <input className="gp-input" placeholder=" " type="password" required minLength={8} maxLength={72} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        <span className="au-float-l">Repeat new password</span>
      </label>
      {confirm && (
        <div className="fx">
          <span className={`mk ${confirm === password ? "ok" : "warn"}`}>{confirm === password ? "✓" : "!"}</span>
          <span className="sm">{confirm === password ? "Passwords match" : "Not matching yet"}</span>
        </div>
      )}
      <button className="gp-btn gp-primary" disabled={busy} style={{ minHeight: 54, fontSize: 16 }}>
        {busy ? "One moment…" : "Save new password"}
      </button>
    </form>
  );
}
