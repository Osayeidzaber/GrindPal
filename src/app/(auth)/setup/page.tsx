"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { ErrorNote } from "@/components/gp/ui";

type Report = { status: "complete" | "check" | "retake"; summary: string; read: string[]; notRead: { what: string; why: string }[]; needsCheck: string[] };
type TT = { classes: { subject: string; day: number | string; start: string; end?: string | null; room?: string | null }[] };
type SY = { subjects: { name: string; topics: string[] }[] };
type Scan<T> = { report: Report; draft: T; disclaimer: string };

const STATUS = { complete: ["All read", "var(--mint)"], check: ["Read, with a few things to check", "var(--orange)"], retake: ["Please retake the photo", "var(--pink)"] } as const;

function ScanStep<T>({ kind, title, hint, onDone }: { kind: "timetable" | "syllabus"; title: string; hint: string; onDone: (d: T | null) => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [res, setRes] = useState<Scan<T> | null>(null);

  const scan = async (file: File) => {
    setErr(null);
    setBusy(true);
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("kind", kind);
      const { upload } = await api<{ upload: { id: string } }>("/api/uploads", { body: form });
      setRes(await api<Scan<T>>("/api/scan", { body: { uploadId: upload.id } }));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="gp-tile gp-stack" style={{ gap: 16, padding: 28 }}>
      <h2 style={{ fontSize: 26 }}>{title}</h2>
      <p className="gp-dim">{hint}</p>
      <ErrorNote>{err}</ErrorNote>
      {!res ? (
        <label className="gp-btn gp-primary" style={{ alignSelf: "flex-start", position: "relative" }} aria-disabled={busy}>
          {busy ? "Reading the photo…" : "Choose a photo"}
          <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" disabled={busy} style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }} onChange={(e) => e.target.files?.[0] && scan(e.target.files[0])} />
        </label>
      ) : (
        <>
          <div className="gp-row" style={{ background: STATUS[res.report.status][1], color: "var(--ink)", fontWeight: 600 }}>
            {STATUS[res.report.status][0]}: {res.report.summary}
          </div>
          <div className="gp-grid">
            <div className="gp-stack" style={{ gridColumn: "span 6" }}>
              <b>What we read</b>
              {res.report.read.map((r) => (
                <span key={r} style={{ fontSize: 14 }}>{r}</span>
              ))}
            </div>
            <div className="gp-stack" style={{ gridColumn: "span 6" }}>
              <b>What we couldn&apos;t read</b>
              {res.report.notRead.length === 0 && res.report.needsCheck.length === 0 && <span className="gp-dim" style={{ fontSize: 14 }}>Nothing missing.</span>}
              {res.report.notRead.map((r) => (
                <span key={r.what} style={{ fontSize: 14 }}>
                  <b style={{ color: "var(--pink)" }}>{r.what}</b> <span className="gp-dim">({r.why})</span>
                </span>
              ))}
              {res.report.needsCheck.map((r) => (
                <span key={r} style={{ fontSize: 14, color: "var(--orange)" }}>Check: {r}</span>
              ))}
            </div>
          </div>
          <span className="gp-note">{res.disclaimer}</span>
          <div style={{ display: "flex", gap: 10 }}>
            <button type="button" className="gp-btn" onClick={() => setRes(null)}>Retake</button>
            <button type="button" className="gp-btn gp-primary" disabled={res.report.status === "retake"} onClick={() => onDone(res.draft)}>Looks right</button>
          </div>
        </>
      )}
      {!res && kind === "syllabus" && (
        <button type="button" className="gp-btn" style={{ alignSelf: "flex-start" }} onClick={() => onDone(null)}>Skip for now</button>
      )}
    </section>
  );
}

export default function Setup() {
  const router = useRouter();
  const [tt, setTt] = useState<TT | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const finish = async (sy: SY | null) => {
    if (!tt) return;
    setSaving(true);
    try {
      await api("/api/setup", {
        body: {
          mode: "replace",
          subjects: [...new Set([...tt.classes.map((c) => c.subject), ...(sy?.subjects.map((s) => s.name) ?? [])])].map((name) => ({ name })),
          timetable: tt.classes.map(({ subject, day, start, end, room }) => ({ subject, day, start, end, room })),
          syllabus: sy?.subjects.map((s) => ({ subject: s.name, topics: s.topics })) ?? [],
          profile: { timezone: Intl.DateTimeFormat().resolvedOptions().timeZone },
        },
      });
      router.push("/dashboard");
    } catch (e) {
      setErr((e as Error).message);
      setSaving(false);
    }
  };

  return (
    <div className="gp-stack" style={{ maxWidth: 760, width: "100%", margin: "0 auto", gap: 20 }}>
      <div className="gp-stack" style={{ gap: 6 }}>
        <span className="gp-dim">Step {tt ? 2 : 1} of 2</span>
        <h1 style={{ fontSize: 40 }}>Set up your study space</h1>
      </div>
      <ErrorNote>{err}</ErrorNote>
      {saving ? (
        <p className="gp-dim">Saving your subjects…</p>
      ) : !tt ? (
        <ScanStep<TT> key="tt" kind="timetable" title="Your class timetable" hint="Take a straight, well-lit photo of the whole week. We use it to work out when homework is due." onDone={(d) => d && setTt(d)} />
      ) : (
        <ScanStep<SY> key="sy" kind="syllabus" title="Your syllabus" hint="A photo of your syllabus or topic list. It powers practice tests and tracks what you've covered." onDone={finish} />
      )}
    </div>
  );
}
