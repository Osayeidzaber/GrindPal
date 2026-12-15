"use client";
import { MathText } from "@/components/gp/math-text";
import { Pal } from "./pal";
import { useState } from "react";
import { useApi } from "@/lib/client";
import { QuickCheck } from "./quick-check";
import { Skeleton } from "./ui";

type Wrong = { question: string; options: string[]; chosen: number | null; answer: number; explanation: string; whyWrong?: string | null; topic: string | null; subject: { id: string; name: string; color: string | null } | null };

const askLive = (q: string, chosen: string | null, right: string) =>
  window.dispatchEvent(new CustomEvent("gp-ask", { detail: `Why is "${right}" right${chosen ? ` instead of "${chosen}"` : ""} for: ${q}` }));

/** Every question you got wrong and haven't got right since. Retest a subject's mistakes in 3 questions. */
export function WrongAnswers() {
  const { data, loading } = useApi<{ wrong: Wrong[]; total: number }>("/api/quiz/wrong");
  const [open, setOpen] = useState<number | null>(null);
  const [whyOpen, setWhyOpen] = useState<number | null>(null);
  const [retest, setRetest] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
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
        {(showAll ? list.slice(0, 12) : list.slice(0, 5)).map((w, i) => (
          <li key={i}>
            <button type="button" className="wa-q" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
              <span className="st" style={{ gap: 2, minWidth: 0 }}><b><MathText>{w.question}</MathText></b><span className="sm dm">{[w.subject?.name, w.topic].filter(Boolean).join(" · ")}</span></span>
            </button>
            {open === i && (
              <div className="st wa-a" style={{ gap: 6 }}>
                {w.chosen !== null && <span className="sm">You said: <s><MathText>{w.options[w.chosen]}</MathText></s></span>}
                <span className="sm"><b>Answer:</b> <MathText>{w.options[w.answer]}</MathText></span>
                {w.explanation && <span className="sm dm"><MathText>{w.explanation}</MathText></span>}
                <div className="fx" style={{ gap: 8, marginTop: 4 }}>
                  <button type="button" className="copy" onClick={() => setWhyOpen(whyOpen === i ? null : i)}>
                    {whyOpen === i ? "Hide Pal's note" : "Ask Pal why"}
                  </button>
                  <button type="button" className="copy" onClick={() => askLive(w.question, w.chosen !== null ? w.options[w.chosen] : null, w.options[w.answer])}>
                    Ask Pal live
                  </button>
                </div>
                {whyOpen === i && (
                  <div className="row" style={{ flexDirection: "column", alignItems: "flex-start", gap: 4 }}>
                    <span className="tag">from quiz · no extra AI</span>
                    <span className="sm">
                      <MathText>{w.whyWrong || w.explanation || "Check the right answer above, or tap Ask Pal live for a step-by-step walkthrough."}</MathText>
                    </span>
                  </div>
                )}
              </div>
            )}
          </li>
        ))}
      </ol>
      {list.length > 5 && (
        <button type="button" className="copy" style={{ alignSelf: "flex-start" }} onClick={() => setShowAll(!showAll)}>
          {showAll ? "Show fewer" : `Show ${Math.min(list.length, 12) - 5} more`}
        </button>
      )}
    </section>
  );
}
