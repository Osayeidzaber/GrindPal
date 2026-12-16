"use client";
import { MathText } from "@/components/gp/math-text";
import { Crumbs } from "@/components/gp/crumbs";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { ErrorNote, Ring, Rows, Pending } from "@/components/gp/ui";
import StatusMark from "@/components/rb/StatusMark";

type Ranked = { title: string; status: string; wrong: number; score: number; reason: string };
type Plan = {
  exam: { id: string; title: string; daysLeft: number; subjectId: string | null };
  ranked: Ranked[];
  plan: { firstStep: string; cram_tips?: string[]; days: { day: number; topics: string[]; minutes: number; how: string }[] } | null;
  aiError: string | null;
  disclaimer: string;
};

// Red / amber / green, the way students rate their own topics.
const rag = (r: Ranked) => (r.wrong > 0 || r.status === "not_started" ? ["Red", "var(--pink)"] : r.status === "in_progress" ? ["Amber", "var(--orange)"] : ["Green", "var(--mint)"]);

// One request per exam per page visit: a remounted effect (React dev / Strict Mode) reuses it instead of
// spending a second AI call, which the per-user AI gap would refuse with 429.
const inflight = new Map<string, Promise<Plan>>();
const loadPlan = (id: string) => {
  let p = inflight.get(id);
  if (!p) {
    p = api<Plan>(`/api/exams/${id}/plan`, { method: "POST" });
    inflight.set(id, p);
    p.finally(() => setTimeout(() => inflight.delete(id), 2000)).catch(() => {});
  }
  return p;
};

export default function ExamPlan() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<Plan | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [allDays, setAllDays] = useState(false);

  // One cached AI call: the same topic state returns the saved plan without a new call.
  useEffect(() => {
    let live = true;
    loadPlan(id).then(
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
        <div className="gp-tile" role="status" aria-live="polite" style={{ display: "flex", alignItems: "center", gap: 16, padding: 20 }}>
          <Image src="/pal/thinking.svg" alt="" width={48} height={48} />
          <Pending label="Working out where to start…" />
        </div>
        <Rows n={3} h={90} />
      </div>
    );

  const n = data.ranked.length;
  const ready = n ? Math.round((100 * data.ranked.filter((r) => rag(r)[0] === "Green").length + 50 * data.ranked.filter((r) => rag(r)[0] === "Amber").length) / n) : 0;
  const near = data.exam.daysLeft <= 3;
  return (
    <div className="st" style={{ gap: 16 }}>
      <Crumbs items={[{ href: "/dashboard", label: "Today" }, { href: "/exams", label: "Exams" }, { label: data.exam.title }]} />
      <div className="g a">
        <section className="c8 t solid stack-sm ex-count" style={{ viewTransitionName: `exam-${data.exam.id}`, background: near ? "var(--pink)" : "var(--lav)", flexDirection: "row", alignItems: "center", gap: 20, padding: 24 }}>
          <span className="big" style={{ fontSize: 96 }}>{data.exam.daysLeft}</span>
          <div className="st" style={{ flex: 1, gap: 4 }}>
            <span className="sm dm">{data.exam.daysLeft === 1 ? "day" : "days"} until</span>
            <h1 style={{ fontSize: 34 }}>{data.exam.title}</h1>
          </div>
          <Image className="pal" src={near ? "/pal/panic.svg" : "/pal/thinking.svg"} alt={near ? "Pal, worried" : "Pal, thinking"} width={110} height={110} />
        </section>
        <section className="c4 t">
          <h2>Readiness</h2>
          <div className="fx" style={{ gap: 16 }}>
            <Ring percent={ready} size={96} stroke={10} color={ready >= 70 ? "var(--mint)" : "var(--orange)"} />
            <div className="st" style={{ gap: 4 }}><span className="big roll" style={{ fontSize: 30 }}>{ready}%</span><span className="sm dm">from quiz mistakes and topic ratings</span></div>
          </div>
          <Link href="/tonight" className="btn pri" style={{ marginTop: "auto" }}>Go to tonight</Link>
        </section>
      </div>

      <section className="t hero a" style={{ flexDirection: "row", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
        <div className="st" style={{ flex: "1 1 280px", gap: 4 }}>
          <span className="lb">Start here, in the next 10 minutes</span>
          <p style={{ fontSize: 22, fontWeight: 650, lineHeight: 1.25 }}><MathText>{data.plan?.firstStep ?? (data.ranked[0] ? `Close your notes and write what you remember about ${data.ranked[0].title}, then check.` : "Pick your weakest topic and write what you remember about it.")}</MathText></p>
        </div>
        <div className="star" style={{ minWidth: 240 }}><Link href={data.exam.subjectId ? `/focus?subject=${data.exam.subjectId}` : "/focus"} className="gp-btn gp-primary" style={{ minHeight: 50 }}>Start a 10-minute session</Link></div>
      </section>

      <div className="g a">
        <section className="c5 t">
          <div className="fx sp"><h2>Your topics, weakest first</h2><span className="tag">rules, no AI</span></div>
          {data.ranked.map((r) => {
            const [label, color] = rag(r);
            return (
              <div key={r.title} className="row">
                <StatusMark status={label === "Green" ? "done" : label === "Amber" ? "running" : "failed"} progress={label === "Amber" ? 0.5 : undefined} color={color} doneColor={color} errorColor={color} size={18} />
                <div className="st" style={{ flex: 1, gap: 4, minWidth: 0 }}>
                  <div className="fx sp"><b>{r.title}</b><span className="sm" style={{ color }}><MathText>{r.reason}</MathText></span></div>
                  <div className="bar" style={{ height: 6 }}><i style={{ width: label === "Green" ? "100%" : label === "Amber" ? "55%" : "20%", background: color }} /></div>
                </div>
              </div>
            );
          })}
          {!n && <span className="sm dm">Add topics to this subject to rank them.</span>}
        </section>
        {!data.plan ? (
          <section className="c7 t">
            <h2>Day by day</h2>
            <ErrorNote>{data.aiError} The topic order on the left still works: start at the top.</ErrorNote>
            <button type="button" className="gp-btn" style={{ alignSelf: "flex-start" }} onClick={() => location.reload()}>Try again</button>
          </section>
        ) : (
        <section className="c7 t">
          <div className="fx sp">
            <h2>Day by day</h2>
            {data.plan.days.length > 5 && (
              <button type="button" className="copy" onClick={() => setAllDays(!allDays)}>
                {allDays ? "First 5 days" : `All ${data.plan.days.length} days`}
              </button>
            )}
          </div>
          {(allDays ? data.plan.days : data.plan.days.slice(0, 5)).map((d) => (
            <div key={d.day} className="row" style={{ alignItems: "flex-start", padding: 16, outline: d.day === 1 ? "1px solid var(--mint)" : undefined }}>
              <span className="big" style={{ fontSize: 20, width: 64, flex: "none" }}>{d.day === 1 ? "Today" : `Day ${d.day}`}</span>
              <span className="st" style={{ gap: 4, flex: 1 }}>
                <b><MathText>{d.topics.join(" + ")}</MathText></b>
                <span className="sm dm"><MathText>{d.how}</MathText></span>
              </span>
              <span className="tag">{d.minutes} min</span>
            </div>
          ))}
          {!!data.plan.cram_tips?.length && (
            <div className="row" style={{ flexDirection: "column", alignItems: "flex-start", gap: 6, padding: 14 }}>
              <span className="tag">High-yield exam tips · bundled, no extra AI</span>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
                {data.plan.cram_tips.map((tip, idx) => <li key={idx}><MathText>{tip}</MathText></li>)}
              </ul>
            </div>
          )}
          <span className="sm dm">The order comes from your quiz results and topics; the AI wrote the daily plan. {data.disclaimer}</span>
        </section>
        )}
      </div>
    </div>
  );
}
