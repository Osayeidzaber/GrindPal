"use client";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/client";
import { ErrorNote } from "./ui";

export function ForgotForm() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const submit = async () => {
    setErr(null);
    setBusy(true);
    try {
      await api("/api/auth/forgot", { body: { email } });
      setSent(true);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (sent)
    return (
      <div className="gp-stack" style={{ maxWidth: 420, gap: 12 }}>
        <h1 className="ta"><span>Check </span><span>your </span><span>email</span></h1>
        <div className="row" style={{ minHeight: 0, padding: 12 }}><span className="mk ok">✓</span><span className="sm">Check your spam folder too.</span></div>
        <p className="gp-dim">If {email} has a GrindPal account, a reset link is on its way. The link expires soon, so use it right away.</p>
        <p className="gp-dim" style={{ fontSize: 14 }}><Link href="/login">Back to log in</Link></p>
      </div>
    );

  return (
    <form className="gp-stack" style={{ width: "100%", maxWidth: 420, gap: 20 }} onSubmit={(e) => (e.preventDefault(), submit())}>
      <h1 className="ta"><span>Forgot </span><span>your </span><span>password?</span></h1>
      <p className="gp-dim">Enter your email and we&apos;ll send you a link to set a new password.</p>
      <ErrorNote>{err}</ErrorNote>
      <label className="au-float">
        <input className="gp-input" placeholder=" " type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <span className="au-float-l">Email</span>
      </label>
      <button className="gp-btn gp-primary" disabled={busy} style={{ minHeight: 54, fontSize: 16 }}>
        {busy ? "One moment…" : "Send reset link"}
      </button>
      <p className="gp-dim" style={{ fontSize: 14 }}>Remembered it? <Link href="/login">Log in</Link></p>
    </form>
  );
}
