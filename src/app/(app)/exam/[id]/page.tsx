"use client";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { ErrorNote, Rows } from "@/components/gp/ui";
import LatticeLoader from "@/components/rb/LatticeLoader";
import StatusMark from "@/components/rb/StatusMark";

type Ranked = { title: string; status: string; wrong: number; score: number; reason: string };
type Plan = {
  exam: { id: string; title: string; daysLeft: number };
  ranked: Ranked[];
  plan: { firstStep: string; days: { day: number; topics: string[]; minutes: number; how: string }[] };
  disclaimer: string;
};

// Red / amber / green, the way students rate their own topics.
const rag = (r: Ranked) => (r.wrong > 0 || r.status === "not_started" ? ["Red", "var(--pink)"] : r.status === "in_progress" ? ["Amber", "var(--orange)"] : ["Green", "var(--mint)"]);

export default function ExamPlan() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<Plan | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // One cached AI call: the same topic state returns the saved plan without a new call.
  useEffect(() => {
    let live = true;
    api<Plan>(`/api/exams/${id}/plan`, { method: "POST" }).then(
      (d) => live && setData(d),
      (e: Error) => live && setErr(e.message),
    );
    return () => {
      live = false;
    };
  }, [id]);

  if (err)
    return (
      <div className="gp-stack" style={{ maxWidth: 640 }}>
        <ErrorNote>{err}</ErrorNote>
        <Link href="/dashboard" className="gp-btn" style={{ alignSelf: "flex-start" }}>Back to today</Link>
      </div>
    );
  if (!data)
    return (
      <div className="gp-stack" style={{ gap: 16 }}>
        <div className="gp-tile" role="status" aria-live="polite" style={{ display: "flex", alignItems: "center", gap: 14, padding: 18 }}>
          <Image src="/pal/thinking.svg" alt="" width={48} height={48} />
          <LatticeLoader label="Working out where to start…" pattern="orbit" />
        </div>
        <Rows n={3} h={90} />
      </div>
    );

  return (
    <>
      <div className="gp-grid">
        <div className="gp-tile gp-solid gp-stack" style={{ gridColumn: "span 4", background: "var(--pink)", gap: 6 }}>
          <span className="gp-big" style={{ fontSize: 72 }}>
            {data.exam.daysLeft}
            <span style={{ fontSize: 22 }}> {data.exam.daysLeft === 1 ? "day" : "days"}</span>
          </span>
          <b>until {data.exam.title}</b>
        </div>
        <div className="gp-tile gp-solid gp-stack" style={{ gridColumn: "span 8", background: "var(--mint)", gap: 8, justifyContent: "center" }}>
          <span style={{ fontWeight: 600 }}>Start here, in the next 10 minutes</span>
          <p style={{ fontSize: 24, fontWeight: 650, lineHeight: 1.25 }}>{data.plan.firstStep}</p>
          <Link href="/focus" className="gp-btn" style={{ alignSelf: "flex-start", background: "var(--ink)", color: "#fff", borderColor: "var(--ink)" }}>
            Start a 10-minute session
          </Link>
        </div>
      </div>

      <div className="gp-grid">
        <section className="gp-tile gp-stack" style={{ gridColumn: "span 5" }}>
          <h2 className="gp-title">Your topics, weakest first</h2>
          <p className="gp-dim" style={{ fontSize: 13 }}>Ranked by rules, not AI: quiz mistakes count most, then topics you haven&apos;t covered yet.</p>
          {data.ranked.map((r) => {
            const [label, color] = rag(r);
            return (
              <div key={r.title} className="gp-row" style={{ minHeight: 48 }}>
                <StatusMark
                  status={label === "Green" ? "done" : label === "Amber" ? "running" : "failed"}
                  progress={label === "Amber" ? 0.5 : undefined}
                  color={color}
                  doneColor={color}
                  errorColor={color}
                  size={18}
                />
                <span className="gp-sub" style={{ color, fontWeight: 650, minWidth: 48 }}>{label}</span>
                <span style={{ flex: 1 }}>{r.title}</span>
                <span className="gp-dim" style={{ fontSize: 12 }}>{r.reason}</span>
              </div>
            );
          })}
        </section>
        <section className="gp-tile gp-stack" style={{ gridColumn: "span 7" }}>
          <h2 className="gp-title">Day by day</h2>
          {data.plan.days.map((d) => (
            <div key={d.day} className="gp-row" style={{ alignItems: "flex-start", padding: 14 }}>
              <span className="gp-big" style={{ fontSize: 22, width: 64, flex: "none" }}>
                {d.day === 1 ? "Today" : `Day ${d.day}`}
              </span>
              <span className="gp-stack" style={{ gap: 4, flex: 1 }}>
                <b>{d.topics.join(" + ")}</b>
                <span className="gp-dim" style={{ fontSize: 14 }}>{d.how}</span>
              </span>
              <span style={{ fontSize: 13, fontWeight: 600, flex: "none" }}>{d.minutes} min</span>
            </div>
          ))}
          <span className="gp-note">The order comes from your quiz results and topics; the AI wrote the daily plan. {data.disclaimer}</span>
        </section>
      </div>
    </>
  );
}
