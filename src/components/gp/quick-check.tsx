"use client";
import { MathText } from "@/components/gp/math-text";
import { Pal } from "./pal";
import { useState } from "react";
import { api } from "@/lib/client";
import { ErrorNote, Pending } from "./ui";

type Quiz = { quizId: string; questions: { question: string; options: string[] }[]; disclaimer?: string };

/**
 * Three questions on the chapter you just studied (AI quiz maker). The quiz names the chapter, so its score feeds
 * that chapter's mastery (src/lib/chapters.ts): testing, not minutes, decides what counts as learnt.
 */
export function QuickCheck({ subjectId, chapter }: { subjectId: string; chapter: string }) {
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [score, setScore] = useState<{ percent: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const start = async () => {
    setBusy(true);
    setErr(null);
    try {
      const z = await api<Quiz>("/api/quiz", { body: { subjectId, topics: [chapter], mode: "normal", count: 3 } });
      setQuiz(z);
      setAnswers(z.questions.map(() => null));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const submit = async () => {
    if (!quiz) return;
    setBusy(true);
    try {
      setScore(await api<{ percent: number }>(`/api/quiz/${quiz.quizId}/submit`, { body: { answers } }));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (score)
    return <div className="fx" role="status" style={{ gap: 12, flexWrap: "nowrap" }}><Pal state={score.percent >= 67 ? "celebrate" : "thinking"} size={52} /><p style={{ margin: 0 }}><b>{score.percent}%</b> on {chapter}. {score.percent >= 67 ? "That's sticking. Saved to the chapter's mastery." : "Saved. Pal will bring this chapter back sooner."}</p></div>;
  if (!quiz)
    return (
      <div className="st" style={{ gap: 6 }}>
        <span className="sm dm">Rereading feels like learning; testing yourself is what makes it stick.</span>
        {busy ? <Pending label="Writing 3 questions…" /> : <button type="button" className="btn pri" onClick={() => void start()}>Check what stuck: 3 questions on {chapter}</button>}
        <ErrorNote>{err}</ErrorNote>
      </div>
    );
  return (
    <div className="st" style={{ gap: 12 }}>
      {quiz.questions.map((q, qi) => (
        <fieldset key={qi} className="st" style={{ border: 0, padding: 0, margin: 0, gap: 6 }}>
          <legend style={{ fontWeight: 600, marginBottom: 6 }}>{qi + 1}. <MathText>{q.question}</MathText></legend>
          {q.options.map((o, oi) => (
            <button key={oi} type="button" className={answers[qi] === oi ? "chip on" : "chip"} aria-pressed={answers[qi] === oi} style={{ justifyContent: "flex-start", textAlign: "left" }}
              onClick={() => setAnswers((cur) => cur.map((a, j) => (j === qi ? oi : a)))}><MathText>{o}</MathText></button>
          ))}
        </fieldset>
      ))}
      <span className="gp-note">{quiz.disclaimer ?? "AI can make mistakes. Check important details with your notes or teacher."}</span>
      <ErrorNote>{err}</ErrorNote>
      <button type="button" className="btn pri" disabled={busy || answers.some((a) => a === null)} onClick={() => void submit()}>Mark it</button>
    </div>
  );
}
