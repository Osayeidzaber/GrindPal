"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { api, useApi } from "@/lib/client";
import { ErrorNote, PageHead, Ring, Rows, Segmented } from "@/components/gp/ui";

type Subjects = { subjects: { id: string; name: string; color: string; topics: { title: string }[] }[] };
type Quiz = { quizId: string; mode: string; secondsPerQuestion: number; questions: { question: string; options: string[]; topic?: string }[]; disclaimer: string };
type Result = { score: number; total: number; percent: number; weakTopics: string[]; review: { question: string; options: string[]; answer_index: number; explanation: string; chosen: number | null; correct: boolean }[] };
type Cards = { cards: { id: string; front: string; back: string }[] };

export default function Learn() {
  const [tab, setTab] = useState<"test" | "cards">("test");
  return (
    <>
      <PageHead title="Study" sub="Practice tests from your syllabus, and flashcards that come back when you're about to forget them.">
        <Segmented label="Study mode" value={tab} onChange={setTab} options={[{ value: "test", label: "Practice test" }, { value: "cards", label: "Flashcards" }]} />
      </PageHead>
      {tab === "test" ? <Test /> : <Flashcards />}
    </>
  );
}

function Test() {
  const subs = useApi<Subjects>("/api/subjects");
  const [cfg, setCfg] = useState({ subjectId: "", mode: "normal" as "normal" | "hard", count: 10 });
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [q, setQ] = useState(0);
  const [left, setLeft] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const started = useRef(0);

  const start = async () => {
    setErr(null);
    setBusy(true);
    try {
      const s = subs.data?.subjects.find((x) => x.id === cfg.subjectId);
      const z = await api<Quiz>("/api/quiz", { body: { subjectId: cfg.subjectId || undefined, topics: s?.topics.slice(0, 10).map((t) => t.title) ?? [], mode: cfg.mode, count: cfg.count } });
      setQuiz(z);
      setAnswers(z.questions.map(() => null));
      setQ(0);
      setLeft(z.secondsPerQuestion);
      started.current = Date.now();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const submit = async (final: (number | null)[]) => {
    if (!quiz) return;
    setBusy(true);
    try {
      setResult(await api<Result>(`/api/quiz/${quiz.quizId}/submit`, { body: { answers: final, timeTakenS: Math.round((Date.now() - started.current) / 1000) } }));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const next = (final = answers) => {
    if (!quiz) return;
    if (q + 1 >= quiz.questions.length) return submit(final);
    setQ(q + 1);
    setLeft(quiz.secondsPerQuestion);
  };

  // Per-question countdown; time out = move on unanswered.
  useEffect(() => {
    if (!quiz || result || busy) return;
    const t = setTimeout(() => (left <= 1 ? next() : setLeft(left - 1)), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, quiz, result, busy]);

  if (result)
    return (
      <div className="gp-grid">
        <div className="gp-tile gp-solid gp-stack" style={{ gridColumn: "span 4", background: result.percent >= 70 ? "var(--mint)" : "var(--orange)", gap: 8 }}>
          <span className="gp-big" style={{ fontSize: 88 }}>{result.percent}%</span>
          <b>{result.score} of {result.total} correct</b>
          {result.weakTopics.length > 0 && <span style={{ fontSize: 14 }}>Revise: {result.weakTopics.join(", ")}</span>}
          <button type="button" className="gp-btn" style={{ background: "var(--ink)", color: "#fff", borderColor: "var(--ink)", alignSelf: "flex-start", marginTop: 8 }} onClick={() => (setResult(null), setQuiz(null))}>
            New test
          </button>
        </div>
        <div className="gp-tile gp-stack" style={{ gridColumn: "span 8" }}>
          {result.review.map((r, i) => (
            <details key={i} className="gp-row" style={{ display: "block" }}>
              <summary style={{ cursor: "pointer", display: "flex", gap: 10, alignItems: "center", minHeight: 36 }}>
                <span className="gp-tag" style={{ background: r.correct ? "var(--mint)" : "var(--pink)", color: "var(--ink)" }}>{r.correct ? "Right" : "Wrong"}</span>
                <span style={{ flex: 1 }}>{r.question}</span>
              </summary>
              <p style={{ marginTop: 10, fontSize: 14 }}>
                Answer: <b>{r.options[r.answer_index]}</b>
                {!r.correct && r.chosen !== null && <span className="gp-dim"> · you chose {r.options[r.chosen]}</span>}
              </p>
              <p className="gp-dim" style={{ marginTop: 6, fontSize: 14 }}>{r.explanation}</p>
            </details>
          ))}
        </div>
      </div>
    );

  if (quiz) {
    const cur = quiz.questions[q];
    const pick = (i: number) => {
      const a = answers.map((x, j) => (j === q ? i : x));
      setAnswers(a);
      next(a);
    };
    return (
      <div className="gp-tile gp-stack" style={{ gap: 22, padding: 32 }}>
        <div style={{ display: "flex", gap: 6 }} aria-hidden>
          {quiz.questions.map((_, i) => (
            <span key={i} style={{ flex: 1, height: 8, borderRadius: 999, background: i < q ? "var(--mint)" : i === q ? "#fff" : "var(--raised)", transition: "background .3s" }} />
          ))}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span className="gp-dim">Question {q + 1} of {quiz.questions.length}{quiz.mode === "hard" ? " · Hard mode" : ""}</span>
          <Ring percent={(100 * left) / quiz.secondsPerQuestion} size={64} stroke={6} color={left <= 5 ? "var(--pink)" : "var(--mint)"}>
            <b aria-live="polite">{left}</b>
          </Ring>
        </div>
        <h2 style={{ fontSize: 30, lineHeight: 1.25, fontWeight: 600 }}>{cur.question}</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12 }}>
          {cur.options.map((o, i) => (
            <button key={i} type="button" className="gp-btn" disabled={busy} style={{ minHeight: 64, justifyContent: "flex-start", borderRadius: 20, fontSize: 16, textAlign: "left" }} onClick={() => pick(i)}>
              <b style={{ color: "var(--mint)" }}>{"ABCD"[i]}</b> {o}
            </button>
          ))}
        </div>
        <span className="gp-note">{quiz.disclaimer}</span>
      </div>
    );
  }

  return (
    <div className="gp-tile gp-stack" style={{ gap: 18, maxWidth: 640 }}>
      <ErrorNote>{err || subs.error}</ErrorNote>
      <label className="gp-label">
        Subject
        <select className="gp-input" value={cfg.subjectId} onChange={(e) => setCfg({ ...cfg, subjectId: e.target.value })}>
          <option value="">Any subject</option>
          {subs.data?.subjects.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </label>
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "flex-end" }}>
        <div className="gp-label">
          Mode
          <Segmented label="Mode" value={cfg.mode} onChange={(mode) => setCfg({ ...cfg, mode })} options={[{ value: "normal", label: "Normal · 60s" }, { value: "hard", label: "Hard · 25s" }]} />
        </div>
        <label className="gp-label">
          Questions
          <select className="gp-input" value={cfg.count} onChange={(e) => setCfg({ ...cfg, count: Number(e.target.value) })}>
            {[5, 10, 15].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      </div>
      <button type="button" className="gp-btn gp-primary" style={{ alignSelf: "flex-start" }} disabled={busy} onClick={start}>
        {busy ? "Writing your questions…" : "Start test"}
      </button>
    </div>
  );
}

function Flashcards() {
  const { data, error, loading, setData } = useApi<Cards>("/api/flashcards?due=1");
  const [flip, setFlip] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const card = data?.cards[0];

  const answer = async (review: "knew" | "forgot") => {
    if (!card || !data) return;
    setFlip(false);
    setData({ cards: data.cards.slice(1) }); // optimistic: next card straight away
    try {
      await api(`/api/flashcards/${card.id}`, { method: "PATCH", body: { review } });
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  if (loading) return <Rows n={1} h={280} />;
  return (
    <div className="gp-stack" style={{ gap: 16, maxWidth: 720 }}>
      <ErrorNote>{error || err}</ErrorNote>
      {!card ? (
        <div className="gp-tile">
          <Image src="/pal/sleepy.svg" alt="" width={80} height={80} />
          <h2 className="gp-title">All caught up.</h2>
          <p className="gp-dim" style={{ marginTop: 6 }}>No cards due today. Make new ones from your notes.</p>
        </div>
      ) : (
        <>
          <span className="gp-dim">{data!.cards.length} due today</span>
          <button type="button" onClick={() => setFlip(!flip)} className="gp-tile" style={{ minHeight: 280, display: "grid", placeItems: "center", textAlign: "center", cursor: "pointer", color: "var(--text)", font: "inherit", fontSize: 26, fontWeight: 600, background: flip ? "var(--raised)" : "var(--surface)", transition: "background .25s" }} aria-label={flip ? "Show question" : "Show answer"}>
            {flip ? card.back : card.front}
          </button>
          {flip ? (
            <div style={{ display: "flex", gap: 10 }}>
              <button type="button" className="gp-btn" style={{ flex: 1 }} onClick={() => answer("forgot")}>Forgot</button>
              <button type="button" className="gp-btn gp-primary" style={{ flex: 1 }} onClick={() => answer("knew")}>Knew it</button>
            </div>
          ) : (
            <span className="gp-note">Tap the card to see the answer.</span>
          )}
        </>
      )}
    </div>
  );
}
