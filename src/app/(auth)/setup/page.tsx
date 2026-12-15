"use client";
import { checkSize, shrinkImage } from "@/lib/shrink";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { api, useApi } from "@/lib/client";
import { TimetableEditor, type Klass } from "@/components/gp/timetable-editor";
import { ErrorNote, Pending } from "@/components/gp/ui";
import StatusMark from "@/components/rb/StatusMark";
import { CURRICULA, type Curriculum } from "@/lib/curriculum";

type Report = { status: "complete" | "check" | "retake"; summary: string; read: string[]; notRead: { what: string; why: string }[]; needsCheck: string[] };
type TT = { classes: { subject: string; day: number | string; start: string; end?: string | null; room?: string | null }[] };
type Scan<T> = { report: Report; draft: T; disclaimer: string };

const STATUS = { complete: ["All read", "var(--mint)"], check: ["Read, with a few things to check", "var(--orange)"], retake: ["Please retake the photo", "var(--pink)"] } as const;

function ScanStep<T>({ kind, title, hint, onDone }: { kind: "timetable"; title: string; hint: string; onDone: (d: T | null) => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [res, setRes] = useState<Scan<T> | null>(null);

  const scan = async (file: File) => {
    setErr(null);
    setBusy(true);
    try {
      const form = new FormData();
      const small = await shrinkImage(file);
      checkSize(small, "That photo");
      form.set("file", small);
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
    <section className="t" style={{ gap: 16, padding: 24 }}>
      <h2 style={{ fontSize: 26 }}>{title}</h2>
      <p className="gp-dim">{hint}</p>
      <ErrorNote>{err}</ErrorNote>
      {!res ? (
        busy ? (
          <div className="gp-row" role="status" aria-live="polite" style={{ minHeight: 68, justifyContent: "center" }}>
            <Pending label="Reading your timetable…" />
          </div>
        ) : (
          <label className="gp-btn gp-primary" style={{ alignSelf: "flex-start", position: "relative" }} aria-disabled={busy}>
            Choose a photo
            <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" disabled={busy} style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }} onChange={(e) => e.target.files?.[0] && scan(e.target.files[0])} />
          </label>
        )
      ) : (
        <>
          <div className="gp-row" style={{ background: STATUS[res.report.status][1], color: "var(--ink)", fontWeight: 600 }}>
            <StatusMark
              status={res.report.status === "complete" ? "done" : res.report.status === "retake" ? "failed" : "running"}
              color="var(--ink)"
              doneColor="var(--ink)"
              errorColor="var(--ink)"
              size={20}
            />
            <span>{STATUS[res.report.status][0]}: {res.report.summary}</span>
          </div>
          {(() => {
            const classes = (res.draft as unknown as TT | null)?.classes ?? [];
            const per = new Map<string, number>();
            for (const c of classes) per.set(c.subject, (per.get(c.subject) ?? 0) + 1);
            const flagged = (n: string) => res.report.needsCheck.some((x) => x.toLowerCase().includes(n.toLowerCase()));
            return per.size > 0 ? (
              <>
                <div className="fx sp"><b>Subjects found</b><span className="tag">{classes.length} lessons · {per.size} subjects</span></div>
                <div className="g a" style={{ gap: 8 }}>
                  {[...per].map(([n, k]) => (
                    <div key={n} className="c4 row" style={{ minHeight: 42 }}>
                      <span className={`mk ${flagged(n) ? "warn" : "ok"}`}>{flagged(n) ? "!" : "✓"}</span>
                      <span className="sm" style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>{n}</span>
                      <span className="sm dm">{k}/wk</span>
                    </div>
                  ))}
                </div>
              </>
            ) : null;
          })()}
          <div className="gp-grid">
            <div className="gp-stack" style={{ gridColumn: "span 6" }}>
              <b>What we read</b>
              {res.report.read.map((r) => (
                <span key={r} style={{ fontSize: 14, display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <StatusMark status="done" size={16} />
                  {r}
                </span>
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
          <div style={{ display: "flex", gap: 12 }}>
            <button type="button" className="gp-btn" onClick={() => setRes(null)}>Retake</button>
            <button type="button" className="gp-btn gp-primary" disabled={res.report.status === "retake"} onClick={() => onDone(res.draft)}>Looks right, let me check</button>
          </div>
        </>
      )}
    </section>
  );
}

/** No timetable photo: type subject names instead. Due dates then default to tomorrow until a timetable is scanned. */
function TypeSubjects() {
  const router = useRouter();
  const [names, setNames] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const add = () => {
    const next = [...names];
    for (const raw of text.split(/[,\n]/)) {
      const t = raw.trim().slice(0, 60);
      const n = t === t.toLowerCase() ? t.charAt(0).toUpperCase() + t.slice(1) : t; // "english" -> "English"
      if (n && next.length < 30 && !next.some((x) => x.toLowerCase() === n.toLowerCase())) next.push(n);
    }
    setNames(next);
    setText("");
  };

  const save = async () => {
    setErr(null);
    setSaving(true);
    try {
      await api("/api/setup", { body: { mode: "merge", subjects: names.map((name) => ({ name })), profile: { timezone: Intl.DateTimeFormat().resolvedOptions().timeZone } } });
      router.push("/diary"); // step 3 of the stepper: first diary
    } catch (e) {
      setErr((e as Error).message);
      setSaving(false);
    }
  };

  return (
    <section className="t" style={{ gap: 16, padding: 24 }}>
      <h2 style={{ fontSize: 22 }}>No photo? Type your subjects</h2>
      <p className="gp-dim">Add the subjects you study. You can scan your timetable later so due dates match your classes.</p>
      <ErrorNote>{err}</ErrorNote>
      <form
        style={{ display: "flex", gap: 12 }}
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input className="gp-input" style={{ flex: 1, minWidth: 0 }} aria-label="Subject name" placeholder="e.g. Maths, Chemistry" maxLength={200} value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="gp-btn" disabled={!text.trim() || names.length >= 30}>Add</button>
      </form>
      {names.length > 0 && (
        <ul style={{ display: "flex", flexWrap: "wrap", gap: 8, listStyle: "none", margin: 0, padding: 0 }}>
          {names.map((n) => (
            <li key={n}>
              <button type="button" className="gp-btn" style={{ minHeight: 36, padding: "0 16px", fontSize: 14 }} aria-label={`Remove ${n}`} onClick={() => setNames(names.filter((x) => x !== n))}>
                {n} <span aria-hidden className="gp-dim">×</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="gp-btn gp-primary" style={{ alignSelf: "flex-start" }} disabled={!names.length || saving} onClick={save}>
        {saving ? "Saving…" : names.length ? `Save ${names.length} ${names.length === 1 ? "subject" : "subjects"}` : "Save subjects"}
      </button>
    </section>
  );
}

/** Optional: which curriculum. Saves on tap; never blocks setup (skippable, and a failed save is not an error). */
function CurriculumPick() {
  const [pick, setPick] = useState<Curriculum | null>(null);
  // Saves run one after another so quick taps can't land out of order and save an earlier choice.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const choose = (c: Curriculum) => {
    setPick(c);
    queue.current = queue.current.then(() => api("/api/me", { method: "PATCH", body: { curriculum: c } }).catch(() => {})); // can be set again in Settings
  };
  return (
    <section className="t" style={{ gap: 12, padding: 24 }} aria-labelledby="cur-h">
      <div className="fx sp"><h2 id="cur-h" style={{ fontSize: 22 }}>What do you study for?</h2><span className="tag">optional</span></div>
      <p className="gp-dim">So Past papers and exam tips match your exam board. Change it any time in Settings.</p>
      <div className="g a" style={{ gap: 8 }} role="radiogroup" aria-label="Curriculum">
        {CURRICULA.map((c) => (
          <button key={c.id} type="button" role="radio" aria-checked={pick === c.id} className="c4 row st" onClick={() => choose(c.id)}
            style={{ alignItems: "flex-start", gap: 4, minHeight: 64, padding: 12, textAlign: "left", outline: pick === c.id ? "2px solid var(--mint)" : undefined }}>
            <b className="sm">{pick === c.id ? "✓ " : ""}{c.name}</b>
            <span className="sm dm">{c.sub}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

export default function Setup() {
  const router = useRouter();
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // A timetable already saved is shown for checking and editing, so nobody has to upload it again.
  const subs = useApi<{ subjects: { name: string; slots: { day_of_week: number; start_time: string; end_time: string | null; room: string | null }[] }[] }>("/api/subjects");
  const saved: Klass[] = (subs.data?.subjects ?? []).flatMap((s) => s.slots.map((x) => ({ subject: s.name, day: x.day_of_week, start: x.start_time, end: x.end_time, room: x.room })));
  const [draft, setDraft] = useState<Klass[] | null>(null);
  const [rescan, setRescan] = useState(false);
  const editing = draft ?? (!rescan && saved.length ? saved : null);

  // Topics are added later, per subject, as the student reaches them (syllabi are often PDFs or missing).
  const finish = async (tt: TT) => {
    setSaving(true);
    try {
      await api("/api/setup", {
        body: {
          mode: "replace",
          subjects: [...new Set(tt.classes.map((c) => c.subject))].map((name) => ({ name })),
          timetable: tt.classes.map(({ subject, day, start, end, room }) => ({ subject, day, start, end, room })),
          profile: { timezone: Intl.DateTimeFormat().resolvedOptions().timeZone },
        },
      });
      router.push(saved.length ? "/schedule" : "/diary"); // came to edit: back to the Planner; new: step 3, first diary
    } catch (e) {
      setErr((e as Error).message);
      setSaving(false);
    }
  };

  return (
    <div className="gp-stack" style={{ maxWidth: 760, width: "100%", margin: "0 auto", gap: 20 }}>
      <div className="fx sp" style={{ gap: 24, flexWrap: "wrap" }}>
        <ol className="gp-steps" aria-label="Setup steps" style={{ flex: "1 1 320px", maxWidth: 420 }}>
          {[["Account", "done"], ["Timetable", "now"], ["First diary", "next"]].map(([l, st], i) => (
            <li key={l} data-state={st} aria-current={st === "now" ? "step" : undefined}><b>{st === "done" ? "✓" : i + 1}</b><span className="gp-steps-l">{l}</span></li>
          ))}
        </ol>
        <Link href="/dashboard" className="btn" style={{ minHeight: 44 }}>Skip for now</Link>
      </div>
      <div className="st" style={{ gap: 4 }}>
        <h1 className="ta">{"Set up your study space".split(" ").map((w, i) => <span key={i}>{w} </span>)}</h1>
        <span className="dm">Snap your class timetable once. Pal uses it to turn &ldquo;next lesson&rdquo; into real due dates.</span>
      </div>
      <ErrorNote>{err}</ErrorNote>
      {saving ? (
        <div className="gp-tile" role="status" aria-live="polite" style={{ display: "grid", placeItems: "center", minHeight: 120 }}>
          <Pending label="Setting up your study space…" />
        </div>
      ) : (
        <>
          <CurriculumPick />
          {subs.loading ? null : editing ? (
            <TimetableEditor key={draft ? "draft" : "saved"} title={draft ? "Check what Pal read" : "Your timetable"} initial={editing} saving={saving} onSave={(classes) => finish({ classes })} onRescan={() => (setDraft(null), setRescan(true))} />
          ) : (
            <>
              <ScanStep<TT> kind="timetable" title="Your class timetable" hint="Take a straight, well-lit photo of the whole week. We use it to work out when homework is due. You can add topics to each subject later, as you reach them." onDone={(d) => d && setDraft(d.classes)} />
              <TypeSubjects />
            </>
          )}
        </>
      )}
    </div>
  );
}
