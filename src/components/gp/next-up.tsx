"use client";
import Link from "next/link";
import { WhyThis } from "./why-this";

export type NextUp = {
  subject: { id: string; name: string; color?: string | null };
  score: number;
  reasons: string[];
  suggestedMinutes: number;
  parts?: { label: string; points: number }[];
  action?: { kind: "task" | "topic" | "review"; text: string; id: string | null };
};

/** "What to study next": one clear pick, the reason in plain words, two runners-up, and the full score in "Why this?". */
export function NextUpCard({ list, examId }: { list: NextUp[]; examId?: string | null }) {
  const [top, ...rest] = list;
  if (!top) return null;
  const why = top.reasons.join(" · ") || "It's had the least time lately.";
  return (
    <section className="t nu">
      <span className="lb">What to study next</span>
      <div className="nu-top">
        <i style={{ background: top.subject.color ?? "var(--mint)" }} aria-hidden />
        <div className="st" style={{ gap: 4, minWidth: 0 }}>
          <h2>{top.subject.name}</h2>
          {top.action && <b className="nu-act">{top.action.text}</b>}
          <span className="sm dm">{why}</span>
        </div>
      </div>
      <WhyThis
        method="rules"
        steps={[
          "Every subject gets points. The highest total is your pick.",
          ...(top.parts ?? []).filter((p) => p.points > 0).map((p) => `${p.label}: +${p.points}`),
          `${top.subject.name} scored ${top.score}.${rest[0] ? ` Next is ${rest[0].subject.name} with ${rest[0].score}.` : ""}`,
          top.action?.kind === "task" ? "The task is your earliest-due homework in this subject." : top.action?.kind === "topic" ? "No homework open here, so it's the first topic you haven't covered." : "",
        ]}
        limits="It only knows what you've logged: tests, homework, quiz scores and study time. Missing tests or marks make it less accurate."
      />
      {rest.length > 0 && (
        <ol className="nu-rest" aria-label="Then">
          {rest.slice(0, 2).map((n) => (
            <li key={n.subject.id}><span>{n.subject.name}</span><small>{n.reasons[0] ?? `score ${n.score}`}</small></li>
          ))}
        </ol>
      )}
      <div className="fx" style={{ marginTop: "auto" }}>
        {/* Start here: Focus opens already set to this subject and the exact chapter or homework. */}
        <Link className="btn pri" href={`/focus?subject=${top.subject.id}${top.action?.id ? `&${top.action.kind === "task" ? "task" : "topic"}=${top.action.id}` : ""}`}>Start here · {top.suggestedMinutes} min</Link>
        {examId && <Link className="sm" href={`/exam/${examId}`}>See exam plan</Link>}
      </div>
    </section>
  );
}
