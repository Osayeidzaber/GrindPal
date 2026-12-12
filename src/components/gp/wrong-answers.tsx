"use client";
import { MathText } from "@/components/gp/math-text";
import { Pal } from "./pal";
import { useState } from "react";
import { useApi } from "@/lib/client";
import { QuickCheck } from "./quick-check";
import { Skeleton } from "./ui";

type Wrong = { question: string; options: string[]; chosen: number | null; answer: number; explanation: string; topic: string | null; subject: { id: string; name: string; color: string | null } | null };

/** Every question you got wrong and haven't got right since. Retest a subject's mistakes in 3 questions. */
export function WrongAnswers() {
  const { data, loading } = useApi<{ wrong: Wrong[]; total: number }>("/api/quiz/wrong");
  const [open, setOpen] = useState<number | null>(null);
  const [retest, setRetest] = useState<string | null>(null);
  if (loading) return <Skeleton h={120} />;
  const list = data?.wrong ?? [];
  const bySubject = [...new Map(list.filter((w) => w.subject).map((w) => [w.subject!.id, w.subject!])).values()];
  return (
    <section className="t wa">
      <div className="fx sp">
        <div className="st" style={{ gap: 2 }}>
          <h2 style={{ fontSize: 20 }}>Wrong answers</h2>
          <span className="sm dm">{list.length ? `${data!.total} to fix. Each one leaves this list when you get it right in a later test.` : "Nothing here. Questions you miss in tests land here until you get them right."}</span>
        </div>
        <span className="tag">rules, no AI</span>
      </div>
      {bySubject.length > 0 && (
        <div className="fx" style={{ gap: 6, flexWrap: "wrap" }}>
          {bySubject.map((s) => (
            <button key={s.id} type="button" className={retest === s.id ? "chip on" : "chip"} onClick={() => setRetest(retest === s.id ? null : s.id)}>Retest {s.name}</button>
          ))}
        </div>
      )}
      {retest && (() => {
        const topics = [...new Set(list.filter((w) => w.subject?.id === retest && w.topic).map((w) => w.topic!))];
        return <QuickCheck key={retest} subjectId={retest} chapter={topics.slice(0, 3).join(", ") || bySubject.find((s) => s.id === retest)!.name} />;
      })()}
      {!list.length && <div className="fx" style={{ gap: 12 }}><Pal state="proud" size={52} /><span className="sm dm">Clean sheet. Take a practice test and Pal will keep track of anything you miss.</span></div>}
      <ol className="wa-list">
        {list.slice(0, 12).map((w, i) => (
          <li key={i}>
            <button type="button" className="wa-q" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
              <span className="st" style={{ gap: 2, minWidth: 0 }}><b><MathText>{w.question}</MathText></b><span className="sm dm">{[w.subject?.name, w.topic].filter(Boolean).join(" · ")}</span></span>
            </button>
            {open === i && (
              <div className="st wa-a" style={{ gap: 4 }}>
                {w.chosen !== null && <span className="sm">You said: <s>{w.options[w.chosen]}</s></span>}
                <span className="sm"><b>Answer:</b> {w.options[w.answer]}</span>
                {w.explanation && <span className="sm dm"><MathText>{w.explanation}</MathText></span>}
              </div>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
