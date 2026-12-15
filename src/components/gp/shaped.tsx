"use client";
import Link from "next/link";
import { useState } from "react";
import { useApi } from "@/lib/client";

export type PersonaRule = { key: string; title: string; why: string; does: string[] };
export type PersonaRes = { rules: PersonaRule[]; on: Record<string, true>; facts: { nextExam: { title: string; subject: string | null; days: number } | null } };

export const usePersona = () => useApi<PersonaRes>("/api/me/persona");

/** "Shaped for you": the rules that changed this student's GrindPal, each one tappable to see when it switched on and what it does. */
export function ShapedForYou({ rules }: { rules: PersonaRule[] }) {
  const [open, setOpen] = useState<string | null>(null);
  if (!rules.length) return null;
  const r = rules.find((x) => x.key === open);
  return (
    <section className="shaped" aria-label="Shaped for you">
      <div className="shaped-row">
        <span className="shaped-lb">Shaped for you</span>
        {rules.map((x) => (
          <button key={x.key} type="button" className="shaped-chip" aria-expanded={open === x.key} onClick={() => setOpen(open === x.key ? null : x.key)}>{x.title}</button>
        ))}
      </div>
      {r && (
        <div className="why-box" role="note">
          <span className="why-tag rules">Rule, no AI</span>
          <span><b>Why it&apos;s on:</b> {r.why}</span>
          <ol>{r.does.map((d) => <li key={d}>{d}</li>)}</ol>
        </div>
      )}
    </section>
  );
}

/** Exam mode banner: only while a test is 7 days away or less. */
export function ExamModeBanner({ exam, href, examId }: { exam: { title: string; days: number }; href?: string; examId?: string }) {
  return (
    <section className="exam-mode" style={examId ? { viewTransitionName: `exam-${examId}` } : undefined}>
      <b className="exam-mode-n">{exam.days === 0 ? "Today" : exam.days}</b>
      <span className="st" style={{ gap: 0, flex: 1, minWidth: 0 }}>
        <span className="sm">Exam mode{exam.days > 0 ? (exam.days === 1 ? " · 1 day to go" : ` · ${exam.days} days to go`) : ""}</span>
        <b>{exam.title}</b>
      </span>
      {href && <Link className="btn" href={href} transitionTypes={["gp-fwd"]}>Revision plan</Link>}
    </section>
  );
}
