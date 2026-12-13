"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { startWipe } from "./wipe";

/** Signs into the sample student. Secondary style: mint stays reserved for the main CTA. */
export function DemoButton({ className = "gp-btn", onError, label = "Try the demo — no sign-up", compact = false }: { className?: string; onError?: (m: string) => void; label?: string; compact?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const go = async () => {
    setBusy(true);
    try {
      const r = await api<{ onboarded: boolean }>("/api/auth/demo", { body: { tz: Intl.DateTimeFormat().resolvedOptions().timeZone } });
      startWipe(() => router.push(r.onboarded ? "/dashboard" : "/setup"));
    } catch (e) {
      const msg = (e as Error).message;
      if (onError) onError(msg);
      else setErr(msg);
      setBusy(false);
    }
  };
  return (
    <>
    <button type="button" className={className} onClick={go} disabled={busy} style={compact ? undefined : { minHeight: 52 }}>
      {busy ? "Opening…" : label}
    </button>
    {err && <span role="alert" className="gp-dim" style={{ fontSize: 14 }}>{err}</span>}
    </>
  );
}
