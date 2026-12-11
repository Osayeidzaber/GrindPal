"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { GoogleButton } from "./google-button";
import { DemoButton } from "./demo-button";
import { ErrorNote } from "./ui";
import RubberSegment from "@/components/rb/RubberSegment";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const params = useSearchParams();
  const initialRole = params.get("role");
  const [f, setF] = useState({ email: "", password: "", nickname: "", grade: "" });
  const [role, setRole] = useState<"student" | "parent" | "teacher">(
    initialRole === "parent" || initialRole === "teacher" ? initialRole : "student",
  );
  const adult = role !== "student";
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const signup = mode === "signup";
  const pw = f.password;
  const strength = pw.length < 8 ? (pw ? 1 : 0) : 1 + Number(pw.length >= 12) + Number(/\d/.test(pw) && /[a-z]/i.test(pw)) + Number(/[^a-z0-9]/i.test(pw));
  const oauthFailed = params.get("error") === "oauth";
  const linkFailed = params.get("error") === "link";
  // proxy.ts sends signed-out visitors to /login?next=<page>. Only same-site paths are honoured (no open redirect).
  const rawNext = params.get("next");
  const next = rawNext && /^\/(?![/\\])[\w\-./]*$/.test(rawNext) && !rawNext.startsWith("/family") && !rawNext.startsWith("/api") ? rawNext : null;

  const submit = async () => {
    setErr(null);
    setBusy(true);
    try {
      if (signup) {
        const r = await api<{ needsEmailConfirmation: boolean }>("/api/auth/signup", {
          body: { email: f.email, password: f.password, nickname: f.nickname, grade: !adult && f.grade ? Number(f.grade) : undefined, role },
        });
        if (r.needsEmailConfirmation) return setSent(true);
        router.push(adult ? "/family" : "/setup");
      } else {
        const r = await api<{ profile: { onboarded: boolean; role: string } }>("/api/auth/login", { body: { email: f.email, password: f.password } });
        router.push(r.profile.role !== "student" ? "/family" : !r.profile.onboarded ? "/setup" : next ?? "/dashboard");
      }
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (sent)
    return (
      <div className="gp-stack" style={{ maxWidth: 420, gap: 12 }}>
        <h1 style={{ fontSize: 30 }}>Check your email</h1>
        <p className="gp-dim">We sent a link to {f.email}. Open it to finish setting up.</p>
      </div>
    );

  return (
    <form className="gp-stack" style={{ width: "100%", maxWidth: 420, gap: 18 }} onSubmit={(e) => (e.preventDefault(), submit())}>
      <h1 className="ta">{(signup ? (adult ? "Follow a student's progress" : "Make your study space") : "Welcome back").split(" ").map((w, i) => <span key={i}>{w} </span>)}</h1>
      {signup && (
        <RubberSegment
          aria-label="I am a"
          className="w-full"
          size="md"
          equalSlots
          trackColor="var(--surface)"
          thumbColor="var(--mint)"
          textColor="var(--dim)"
          activeTextColor="var(--ink)"
          items={[
            { value: "student", label: "Student" },
            { value: "parent", label: "Parent" },
            { value: "teacher", label: "Teacher" },
          ]}
          value={role}
          onChange={(v) => setRole(v as "student" | "parent" | "teacher")}
        />
      )}
      <p className="gp-dim">
        {!signup ? "Log in to see tonight's plan, or your students' progress."
          : adult ? "After signing up, enter the link code your child or student makes in their GrindPal settings. You'll see their progress, never their notes."
          : "Use a nickname, not your real name. Don't reuse a password from another site."}
      </p>
      <ErrorNote>{err ?? (oauthFailed ? "Discord sign-in didn't work. Try again or use email." : linkFailed ? "That link didn't work. It may have been used already or expired — request a new one." : null)}</ErrorNote>
      {!adult && <>
      {!signup && <DemoButton onError={setErr} />}
      <GoogleButton onError={setErr} />
      <a href={`/auth/oauth?provider=discord&next=${encodeURIComponent(next ?? "/dashboard")}`} className="gp-btn" style={{ minHeight: 52 }}>
        <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.3a18.4 18.4 0 0 0-5.6 0L8.6 3a19.7 19.7 0 0 0-4.9 1.5C.6 9.1-.3 13.6.1 18a19.9 19.9 0 0 0 6 3l1.3-2.1a12.9 12.9 0 0 1-2-1l.5-.4a14.2 14.2 0 0 0 12.2 0l.5.4c-.6.4-1.3.7-2 1l1.3 2.1a19.8 19.8 0 0 0 6-3c.5-5.1-.8-9.6-3.6-13.6ZM8 15.3c-1.2 0-2.2-1.1-2.2-2.4S6.8 10.5 8 10.5s2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Z"/></svg>
        Continue with Discord
      </a>
      <div className="au-or">or with email</div>
      </>}
      {signup && (
        <div style={{ display: "flex", gap: 12 }}>
          <label className="gp-label" style={{ flex: 1, minWidth: 0 }}>
            {adult ? (role === "teacher" ? "Name students know you by" : "Display name") : "Nickname"}
            <input className="gp-input" required maxLength={40} autoComplete="nickname" value={f.nickname} onChange={(e) => setF({ ...f, nickname: e.target.value })} />
          </label>
          {!adult && (
            <label className="gp-label" style={{ width: 110 }}>
              Grade
              <input className="gp-input" type="number" min={1} max={13} value={f.grade} onChange={(e) => setF({ ...f, grade: e.target.value })} />
            </label>
          )}
        </div>
      )}
      <label className="gp-label">
        Email
        <input className="gp-input" type="email" required autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
      </label>
      <label className="gp-label">
        Password
        <input className="gp-input" type="password" required minLength={8} maxLength={72} autoComplete={signup ? "new-password" : "current-password"} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        {signup && f.password && (
          <>
            <span className="au-meter" aria-hidden>{[0, 1, 2, 3].map((k) => <i key={k} style={{ background: k < strength ? (strength >= 3 ? "var(--mint)" : "var(--orange)") : undefined }} />)}</span>
            <span className="sm dm">{f.password.length < 8 ? `${8 - f.password.length} more characters` : strength >= 3 ? "Good." : "OK. Mix in numbers or symbols to make it stronger."}</span>
          </>
        )}
        {!signup && <Link href="/forgot" style={{ fontSize: 14 }}>Forgot your password?</Link>}
      </label>
      <button className="gp-btn gp-primary" disabled={busy} style={{ minHeight: 54, fontSize: 16 }}>
        {busy ? "One moment…" : signup ? "Create account" : "Log in"}
      </button>
      {signup && !adult && (
        <div className="t au-next" style={{ gap: 8, padding: 14 }} aria-label="What happens next">
          <b className="sm">What happens next · about 2 minutes</b>
          {[["Pick your curriculum", "So tips match your exam board."], ["Snap your timetable", "Or type your subjects. Skippable."], ["Add tonight's homework", "A diary photo, or just type it."]].map(([t, d], i) => (
            <div key={t} className="fx" style={{ gap: 10, flexWrap: "nowrap" }}>
              <span className="tag" style={{ flex: "none" }}>{i + 1}</span>
              <span className="st" style={{ gap: 0 }}><span className="sm">{t}</span><span className="sm dm">{d}</span></span>
            </div>
          ))}
          <span className="sm dm">Every step after this one can be skipped.</span>
        </div>
      )}
      {signup && !adult && <DemoButton onError={setErr} />}
      <p className="gp-dim" style={{ fontSize: 14 }}>
        {signup ? (
          <>Have an account? <Link href="/login">Log in</Link></>
        ) : (
          <>New here? <Link href="/signup">Make an account</Link></>
        )}
      </p>
    </form>
  );
}
