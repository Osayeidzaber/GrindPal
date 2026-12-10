"use client";
import Link from "next/link";
import { useState } from "react";
import { api, fmtMin, useApi } from "@/lib/client";
import { ErrorNote, Rows } from "@/components/gp/ui";

type Student = {
  link_id: string; student_id: string; nickname: string; grade: number | null; linked_at: string;
  week_minutes: number; week_done: number; overdue: number; next_exam_title: string | null; next_exam_date: string | null;
};
type Data = { me: { nickname: string; role: "parent" | "teacher" }; students: Student[] };

const shortDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export default function Family() {
  const { data, error, loading, reload } = useApi<Data>("/api/family");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  const link = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setOk(null);
    try {
      const r = await api<{ nickname: string }>("/api/family", { body: { code } });
      setOk(`Linked to ${r.nickname}.`);
      setCode("");
      reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Rows n={3} h={96} />;
  if (!data) return <ErrorNote>{error}</ErrorNote>;
  const teacher = data.me.role === "teacher";

  return (
    <>
      <section className="fm-head">
        <h1>Hi {data.me.nickname}</h1>
        <p className="gp-dim">{teacher ? "Your linked students" : "Your linked children"}: study time, homework, grades and tests. Read only, and only for students who gave you a code.</p>
      </section>

      <form className="gp-tile fm-link" onSubmit={link}>
        <label className="gp-label fm-code">
          Link a {teacher ? "student" : "child"}
          <input className="gp-input" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="8-letter code, e.g. K7QM3XPA" maxLength={12} autoCapitalize="characters" autoComplete="off" spellCheck={false} inputMode="text" />
        </label>
        <button className="gp-btn gp-primary" disabled={busy || code.replace(/\s/g, "").length < 8}>{busy ? "Linking…" : "Link"}</button>
        <p className="gp-note fm-hint">The student makes the code in GrindPal → Settings → Parents and teachers. It works once and expires after 24 hours.</p>
        {ok && <p role="status" className="fm-ok">{ok}</p>}
        <ErrorNote>{err}</ErrorNote>
      </form>

      {data.students.length === 0 ? (
        <section className="gp-tile fm-empty">
          <b>No one linked yet.</b>
          <p className="gp-dim">Ask your {teacher ? "student" : "child"} to open Settings, tap &ldquo;Make a code&rdquo; and give it to you.</p>
        </section>
      ) : (
        <ul className="fm-cards">
          {data.students.map((s) => (
            <li key={s.link_id}>
              <Link href={`/family/${s.student_id}`} className="gp-tile fm-card">
                <span className="fm-card-head"><b>{s.nickname}</b>{s.grade ? <span className="gp-dim">Grade {s.grade}</span> : null}</span>
                <span className="fm-nums">
                  <span><b>{fmtMin(Number(s.week_minutes))}</b><small className="gp-dim">focus, 7 days</small></span>
                  <span><b>{s.week_done}</b><small className="gp-dim">homework done</small></span>
                  <span><b className={Number(s.overdue) ? "fm-warn" : undefined}>{s.overdue}</b><small className="gp-dim">overdue</small></span>
                </span>
                <span className="gp-dim fm-next">{s.next_exam_title ? `Next test: ${s.next_exam_title}, ${shortDate(s.next_exam_date!)}` : "No tests coming up"}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
