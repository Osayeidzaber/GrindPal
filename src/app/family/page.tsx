"use client";
import Link from "next/link";
import { useState } from "react";
import { api, fmtMin, useApi } from "@/lib/client";
import { ErrorNote, Skeleton } from "@/components/gp/ui";
import { Empty } from "@/components/gp/empty";
import CodeSlots from "@/components/rb/CodeSlots";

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

  if (loading)
    return (
      <div className="st" style={{ gap: 16 }} aria-busy="true" aria-label="Loading">
        <Skeleton h={64} w={320} />
        <div className="g">{[0, 1, 2].map((i) => <div key={i} className="c4"><Skeleton h={220} /></div>)}</div>
      </div>
    );
  if (!data) return <ErrorNote>{error}</ErrorNote>;
  const teacher = data.me.role === "teacher";

  const upcoming = data.students.filter((s) => s.next_exam_title);
  const initials = (n: string) => n.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const COLORS = ["var(--lav)", "var(--orange)", "var(--pink)"]; // mint is for actions only

  return (
    <div className="st" style={{ gap: 16 }}>
      <div className="head">
        <div className="st" style={{ gap: 4 }}>
          <h1 className="ta"><span>Hi </span><span>{data.me.nickname}</span></h1>
          <span className="dm">{teacher ? "Your linked students" : "Your linked children"}. You see totals only, never their tasks, notes or photos.</span>
        </div>
      </div>

      <div className="g a">
        {data.students.map((s, i) => (
          <Link key={s.link_id} href={`/family/${s.student_id}`} className="c4 t spot" style={{ color: "var(--text)" }}>
            <div className="fx">
              <i className="av"><i style={{ background: COLORS[i % COLORS.length], width: 42, height: 42, fontSize: 14 }}>{initials(s.nickname)}</i></i>
              <div className="st" style={{ gap: 0, flex: 1 }}><b>{s.nickname}</b><span className="sm dm">{s.grade ? `Grade ${s.grade}` : "Student"}</span></div>
              <span className="tag" style={{ color: Number(s.overdue) ? "var(--orange)" : "var(--text)" }}>{Number(s.overdue) ? `${s.overdue} overdue` : Number(s.week_minutes) ? "On track" : "Quiet week"}</span>
            </div>
            <div className="g" style={{ gap: 8 }}>
              <div className="c4 row" style={{ flexDirection: "column", alignItems: "flex-start", gap: 0, minHeight: 0, padding: 8 }}><b className="big roll" style={{ fontSize: 20 }}>{fmtMin(Number(s.week_minutes))}</b><span className="sm dm">focus, 7 days</span></div>
              <div className="c4 row" style={{ flexDirection: "column", alignItems: "flex-start", gap: 0, minHeight: 0, padding: 8 }}><b className="big roll" style={{ fontSize: 20 }}>{s.week_done}</b><span className="sm dm">homework done</span></div>
              <div className="c4 row" style={{ flexDirection: "column", alignItems: "flex-start", gap: 0, minHeight: 0, padding: 8 }}><b className="big roll" style={{ fontSize: 20, color: Number(s.overdue) ? "var(--orange)" : undefined }}>{s.overdue}</b><span className="sm dm">overdue</span></div>
            </div>
            <div className="fx sp"><span className="sm dm">{s.next_exam_title ? `Next test: ${s.next_exam_title}, ${shortDate(s.next_exam_date!)}` : "No tests coming up"}</span><span className="sm" style={{ color: "var(--mint)" }}>Open</span></div>
          </Link>
        ))}

        <form className="c4 t" onSubmit={link}>
          <h2>Link {data.students.length ? "another" : "a"} {teacher ? "student" : "child"}</h2>
          <p className="sm dm">Ask them for the 8-letter code in their GrindPal Settings. It works once, for 24 hours.</p>
          <CodeSlots length={8} mode="alphanumeric" value={code} onChange={setCode} ariaLabel="8-letter link code" status={ok ? "success" : err ? "error" : "idle"} />
          <button className="btn pri" disabled={busy || code.replace(/\s/g, "").length < 8}>{busy ? "Linking…" : "Link"}</button>
          {ok && <p role="status" className="sm" style={{ color: "var(--mint)" }}>{ok}</p>}
          <ErrorNote>{err}</ErrorNote>
          <div className="row" style={{ minHeight: 0, padding: 12 }}><span className="sm dm">Either of you can unlink at any time.</span></div>
        </form>
      </div>

      {data.students.length === 0 ? (
        <section className="t">
          <Empty mood="sleepy" text={<>No one linked yet. Ask your {teacher ? "student" : "child"} to open Settings, tap &ldquo;Make a code&rdquo; and give it to you.</>} />
        </section>
      ) : (
        <section className="t a">
          <div className="fx sp"><h2>Coming up</h2><span className="sm dm">next tests</span></div>
          <div className="g" style={{ gap: 8 }}>
            {data.students.map((s, i) => (
              <div key={s.link_id} className="c3 row">
                <span className="dot" style={{ background: COLORS[i % COLORS.length] }} />
                <div className="st" style={{ gap: 0 }}>
                  <b className="sm">{s.nickname}{s.next_exam_title ? ` · ${s.next_exam_title}` : ""}</b>
                  <span className="sm dm">{s.next_exam_date ? shortDate(s.next_exam_date) : "nothing scheduled"}</span>
                </div>
              </div>
            ))}
          </div>
          {upcoming.length === 0 && <span className="sm dm">No tests coming up.</span>}
        </section>
      )}
    </div>
  );
}
