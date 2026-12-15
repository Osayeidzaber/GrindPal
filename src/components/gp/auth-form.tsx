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
  const [touched, setTouched] = useState(false);
  const signup = mode === "signup";
  const pw = f.password;
  const emailBad = (touched || f.email.length > 5) && !!f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email);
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
        <p className="gp-dim">We sent a link to {f.email}. Open it to finish setting up. Check your spam folder too.</p>
        {/* The server answers the same for an address that already has an account, so nobody can probe who's signed up. */}
        <p className="gp-dim sm">No email after a few minutes? The address may already have an account: try logging in or resetting your password.</p>
        <ErrorNote>{err}</ErrorNote>
        <div className="fx" style={{ gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="gp-btn" disabled={busy} onClick={() => void submit()}>{busy ? "One moment…" : "Resend email"}</button>
          <button type="button" className="gp-btn" onClick={() => setSent(false)}>Change email</button>
          <Link className="gp-btn" href="/login">Back to log in</Link>
        </div>
      </div>
    );

  return (
    <form className="gp-stack" style={{ width: "100%", maxWidth: 420, gap: 20 }} onSubmit={(e) => (e.preventDefault(), submit())}>
      <h1 className="ta">{(signup ? (adult ? "Follow a student's progress" : "Make your study space") : "Welcome back").split(" ").map((w, i) => <span key={i}>{w} </span>)}</h1>
      {signup && (
        <RubberSegment
          aria-label="I am a"
          className="w-full"
          size="md"
          equalSlots
          trackColor="var(--surface)"
          thumbColor="oklch(0.97 0.003 285)"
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
          <Float label={adult ? (role === "teacher" ? "Name students know you by" : "Display name") : "Nickname"} style={{ flex: 1, minWidth: 0 }}>
            <input className="gp-input" placeholder=" " required maxLength={40} autoComplete="nickname" value={f.nickname} onChange={(e) => setF({ ...f, nickname: e.target.value })} />
          </Float>
          {!adult && (
            <Float label="Grade" style={{ width: 112 }}>
              <input className="gp-input" placeholder=" " type="number" inputMode="numeric" min={1} max={13} value={f.grade} onChange={(e) => setF({ ...f, grade: e.target.value })} />
            </Float>
          )}
        </div>
      )}
      <Float label="Email" error={emailBad ? "That doesn't look like an email address yet. Check for an @ and a dot." : undefined}>
        <input className="gp-input" placeholder=" " type="email" required autoComplete="email" aria-invalid={emailBad || undefined} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} onBlur={() => setTouched(true)} />
      </Float>
      <Float label="Password">
        <input className="gp-input" placeholder=" " type="password" required minLength={8} maxLength={72} autoComplete={signup ? "new-password" : "current-password"} aria-describedby={signup ? "pw-rules" : undefined} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
      </Float>
      {signup && (
        <ul id="pw-rules" className="au-rules" aria-live="polite">
          {[["At least 8 characters", pw.length >= 8], ["A letter and a number", /\d/.test(pw) && /[a-z]/i.test(pw)], ["12+ characters or a symbol, for extra strength", pw.length >= 12 || /[^a-z0-9]/i.test(pw)]].map(([t, ok]) => (
            <li key={t as string} data-ok={ok || undefined}><span aria-hidden>{ok ? "✓" : "·"}</span>{t as string}<span className="sr-only">{ok ? " (done)" : " (not yet)"}</span></li>
          ))}
        </ul>
      )}
      {!signup && <Link href="/forgot" style={{ fontSize: 14, alignSelf: "flex-start" }}>Forgot your password?</Link>}
      <button className="gp-btn gp-primary" disabled={busy} style={{ minHeight: 56, fontSize: 16 }}>
        {busy ? "One moment…" : signup ? "Create account" : "Log in"}
      </button>
      {signup && <p className="sm dm" style={{ margin: 0 }}>By creating an account you agree to the <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy</Link> notice. Under 16? Ask a parent or guardian first.</p>}
      {signup && !adult && (
        <div className="t au-next" style={{ gap: 8, padding: 16 }} aria-label="What happens next">
          <b className="sm">What happens next · about 2 minutes</b>
          {[["Pick your curriculum", "So tips match your exam board."], ["Snap your timetable", "Or type your subjects. Skippable."], ["Add tonight's homework", "A diary photo, or just type it."]].map(([t, d], i) => (
            <div key={t} className="fx" style={{ gap: 12, flexWrap: "nowrap" }}>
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

/** Floating label: sits inside the field like a placeholder, then shrinks above the text on focus or once typed in.
 *  The input must carry placeholder=" " (that's how CSS knows it's empty). Errors show under the field in plain words. */
function Float({ label, error, style, children }: { label: string; error?: string; style?: React.CSSProperties; children: React.ReactNode }) {
  return (
    <label className="au-float" style={style}>
      {children}
      <span className="au-float-l">{label}</span>
      {error && <span className="gp-field-err" role="alert">{error}</span>}
    </label>
  );
}
