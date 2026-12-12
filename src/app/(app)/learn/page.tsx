"use client";
import { Empty } from "@/components/gp/empty";
import Link from "next/link";
import { usePersona } from "@/components/gp/shaped";
import { Pal } from "@/components/gp/pal";
import { useEffect, useRef, useState } from "react";
import { api, useApi } from "@/lib/client";
import { Notes } from "@/components/gp/notes";
import { Technique } from "@/components/gp/technique";
import { ErrorNote, Ring, Segmented, Skeleton, Swap, Pending } from "@/components/gp/ui";
import { Select } from "@/components/gp/select";
import { TeachPal } from "@/components/gp/teach";
import { MemoryForecast } from "@/components/gp/memory";
import { WrongAnswers } from "@/components/gp/wrong-answers";
import FlipCard from "@/components/rb/FlipCard";
import StatusMark from "@/components/rb/StatusMark";

type Subjects = { subjects: { id: string; name: string; color: string; topics: { title: string }[] }[] };
type Quiz = { quizId: string; mode: string; secondsPerQuestion: number; questions: { question: string; options: string[]; topic?: string }[]; disclaimer: string };
type Result = { score: number; total: number; percent: number; weakTopics: string[]; addedTopics?: string[]; review: { question: string; options: string[]; answer_index: number; explanation: string; chosen: number | null; correct: boolean }[] };
type Cards = { cards: { id: string; front: string; back: string }[] };

export default function Learn() {
  const [tab, setTab] = useState<"test" | "cards" | "notes" | "teach" | "technique">("test");
  // Drawer and tab-bar shortcuts land here as /learn#notes, #technique, #test, #cards.
  useEffect(() => {
    const go = () => {
      const h = location.hash.slice(1);
      if (h === "test" || h === "cards" || h === "notes" || h === "technique") setTab(h);
    };
    const f = requestAnimationFrame(go);
    window.addEventListener("hashchange", go);
    return () => (cancelAnimationFrame(f), window.removeEventListener("hashchange", go));
  }, []);
  const due = useApi<Cards>("/api/flashcards?due=1");
  return (
    <div className="st" style={{ gap: 16 }}>
      <div className="head">
        <div className="st" style={{ gap: 4 }}>
          <h1 className="ta"><span>Study</span></h1>
          <span className="dm">{due.data ? `${due.data.cards.length} card${due.data.cards.length === 1 ? "" : "s"} due` : "Practice tests, flashcards and Teach Pal"}</span>
        </div>
        <span className="lr-tabs"><Segmented label="Study mode" value={tab} onChange={setTab} options={[{ value: "test", label: <><span className="ph-hide">Practice test</span><span className="ph-only">Test</span></> }, { value: "cards", label: <><span className="ph-hide">Flashcards</span><span className="ph-only">Cards</span></> }, { value: "notes", label: "Notes" }, { value: "teach", label: "Teach Pal" }, { value: "technique", label: <><span className="ph-hide">Exam technique</span><span className="ph-only">Technique</span></> }]} /></span>
      </div>
      <div className="g a">
        <section className={tab === "technique" ? "c9" : "c9 t hero"} style={tab === "technique" ? undefined : { padding: 24 }}>
          <Swap k={tab}>{tab === "test" ? <Test /> : tab === "cards" ? <Flashcards /> : tab === "notes" ? <Notes /> : tab === "technique" ? <Technique /> : <TeachPal />}</Swap>
        </section>
        <aside className="c3 st lr-side merge" style={{ gap: 12 }}>
          {/* One headline number for the session, then a quiet explainer: the tabs above are the only mode switch. */}
          <button type="button" className="t solid lr-due" style={{ background: "var(--lav)" }} onClick={() => setTab("cards")}>
            <span className="sm">Flashcards due</span>
            <span className="big roll" style={{ fontSize: 48 }}>{due.data ? due.data.cards.length : "–"}</span>
            <span className="sm">{due.data?.cards.length ? "Ten minutes clears most of them." : "Nothing due. Make cards from a note."}</span>
          </button>
          <details className="t lr-modes">
            <summary>What each mode does</summary>
            <dl>
              {([["Flashcards", "Come back right before you'd forget them."], ["Practice test", "Timed questions on your weak topics."], ["Notes", "Summarise a note or turn it into cards."], ["Teach Pal", "Explain a topic; see what you missed."], ["Exam technique", "Decode a question's command word and marks."]] as const).map(([t, d]) => (
                <div key={t}><dt>{t}</dt><dd className="sm dm">{d}</dd></div>
              ))}
            </dl>
          </details>
        </aside>
        {tab === "test" && <div className="c12"><WrongAnswers /></div>}
      </div>
    </div>
  );
}

function Test() {
  const subs = useApi<Subjects>("/api/subjects");
  const [cfg, setCfg] = useState({ subjectId: "", mode: "normal" as "normal" | "hard", count: 10 });
  // Rule: exam mode or strong recent quizzes start on Hard; struggling keeps Normal. The student can still switch.
  const persona = usePersona();
  const hardWhy = persona.data && !persona.data.on.struggling ? persona.data.rules.find((r) => r.key === "exam_mode" || r.key === "strong") : undefined;
  const picked = useRef(false);
  useEffect(() => { if (hardWhy && !picked.current) { picked.current = true; setCfg((c) => ({ ...c, mode: "hard" })); } }, [hardWhy]);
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
      <div className="gp-stack" style={{ maxWidth: 640, gap: 20, width: "100%", margin: "0 auto" }}>
        <div className="gp-stack" style={{ alignItems: "center", textAlign: "center", gap: 8, padding: "12px 0" }}>
          <span className="gp-big" style={{ fontSize: 72, color: result.percent >= 70 ? "var(--mint)" : "var(--orange)" }}>{result.percent}%</span>
          <b>{result.score} of {result.total} correct</b>
          {result.weakTopics.length > 0 && <span className="gp-sub">Revise: {result.weakTopics.join(", ")}</span>}
          {!!result.addedTopics?.length && <span className="gp-sub">Added to your <Link href="/study" style={{ color: "var(--mint)" }}>Study space</Link> topics: {result.addedTopics.join(", ")}</span>}
        </div>
        <button type="button" className="gp-btn gp-primary" style={{ minHeight: 54 }} onClick={() => (setResult(null), setQuiz(null))}>New test</button>
        <div className="gp-sec"><h2>Review</h2></div>
        <div className="gp-list">
          {result.review.map((r, i) => (
            <details key={i} style={{ display: "block" }}>
              <summary style={{ cursor: "pointer", display: "flex", gap: 12, alignItems: "center", minHeight: 36 }}>
                <StatusMark status={r.correct ? "done" : "failed"} size={20} errorColor="var(--pink)" />
                <span style={{ flex: 1 }}>{r.question}</span>
              </summary>
              <p style={{ marginTop: 12, fontSize: 14 }}>
                Answer: <b>{r.options[r.answer_index]}</b>
                {!r.correct && r.chosen !== null && <span className="gp-dim"> · you chose {r.options[r.chosen]}</span>}
              </p>
              <p className="gp-dim" style={{ marginTop: 8, fontSize: 14 }}>{r.explanation}</p>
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
      <div className="gp-stack" style={{ gap: 20, maxWidth: 720, width: "100%", margin: "0 auto" }}>
        <div style={{ display: "flex", gap: 8 }} aria-hidden>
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
        <h2 style={{ fontSize: "clamp(21px, 5.5vw, 28px)", lineHeight: 1.3 }}>{cur.question}</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12 }}>
          {cur.options.map((o, i) => (
            <button key={i} type="button" className="gp-btn" disabled={busy} style={{ minHeight: 58, justifyContent: "flex-start", borderRadius: "var(--r-in)", fontSize: 16, textAlign: "left", whiteSpace: "normal", gap: 12, background: "var(--surface)" }} onClick={() => pick(i)}>
              <b style={{ color: "var(--mint)" }}>{"ABCD"[i]}</b> {o}
            </button>
          ))}
        </div>
        <span className="gp-note">{quiz.disclaimer}</span>
      </div>
    );
  }

  return (
    <div className="gp-stack" style={{ gap: 20, width: "100%" }}>
      <div className="st" style={{ gap: 4 }}>
        <h2 style={{ margin: 0 }}>Practice test</h2>
        <span className="sm dm">Timed questions on your weakest topics. Pal writes them fresh each time.</span>
      </div>
      <ErrorNote>{err || subs.error}</ErrorNote>
      <div className="gp-label">
        Subject
        <Select
          label="Subject"
          value={cfg.subjectId}
          onChange={(subjectId) => setCfg({ ...cfg, subjectId })}
          options={[{ value: "", label: "Any subject" }, ...(subs.data?.subjects ?? []).map((s) => ({ value: s.id, label: s.name }))]}
        />
      </div>
      <details className="lr-opts" open={!!hardWhy || undefined}>
        <summary>Options · {cfg.mode === "hard" ? "Hard, 25s" : "Normal, 60s"} · {cfg.count} questions</summary>
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "flex-end" }}>
        <div className="gp-label">
          Mode
          <Segmented label="Mode" value={cfg.mode} onChange={(mode) => setCfg({ ...cfg, mode })} options={[{ value: "normal", label: "Normal · 60s" }, { value: "hard", label: "Hard · 25s" }]} />
          {hardWhy && cfg.mode === "hard" && <span className="sm dm">Started on Hard: {hardWhy.title.toLowerCase()} is on. {hardWhy.why}</span>}
        </div>
        <div className="gp-label">
          Questions
          <Segmented label="Questions" value={String(cfg.count)} onChange={(n) => setCfg({ ...cfg, count: Number(n) })} options={["5", "10", "15"].map((n) => ({ value: n, label: n }))} />
        </div>
      </div>
      </details>
      {busy ? (
        <div className="gp-tile" role="status" aria-live="polite" style={{ display: "grid", placeItems: "center", minHeight: 92, padding: 20 }}>
          <Pending label="Writing your questions…" />
        </div>
      ) : (
        <button type="button" className="gp-btn gp-primary" style={{ minHeight: 54, maxWidth: 360 }} onClick={start}>
          Start test
        </button>
      )}
      <QuizHistory names={Object.fromEntries((subs.data?.subjects ?? []).map((s) => [s.id, s.name]))} />
    </div>
  );
}

type Past = { quizzes: { id: string; subject_id: string | null; topics: string[] | null; mode: string; created_at: string; attempts: { score: number; total: number; created_at: string }[] }[] };

/** Past practice tests with their best score: no AI, reads /api/quiz. */
function QuizHistory({ names }: { names: Record<string, string> }) {
  const { data } = useApi<Past>("/api/quiz");
  const done = (data?.quizzes ?? []).filter((q) => q.attempts.length > 0);
  if (!done.length) return null;
  return (
    <details className="gp-details">
      <summary className="gp-dim">Past tests ({done.length})</summary>
      <div className="gp-list" style={{ marginTop: 12 }}>
        {done.map((q) => {
          const best = Math.max(...q.attempts.map((a) => (a.total ? (100 * a.score) / a.total : 0)));
          const last = q.attempts[0];
          return (
            <div key={q.id}>
              <Ring percent={best} size={40} stroke={5} color={best >= 70 ? "var(--mint)" : "var(--dim)"} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <b>{(q.subject_id && names[q.subject_id]) || "Any subject"}{q.mode === "hard" ? " · hard" : ""}</b>
                <span className="gp-sub" style={{ display: "block" }}>
                  Last {last.score}/{last.total} · best {Math.round(best)}% · {q.attempts.length} attempt{q.attempts.length === 1 ? "" : "s"} · {new Date(last.created_at).toLocaleDateString("en", { day: "numeric", month: "short" })}
                </span>
              </span>
            </div>
          );
        })}
      </div>
    </details>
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
    const before = data;
    setData({ cards: data.cards.slice(1) }); // optimistic: next card straight away
    try {
      await api(`/api/flashcards/${card.id}`, { method: "PATCH", body: { review } });
    } catch (e) {
      setData(before); // put the card back so the review isn't silently lost
      setErr((e as Error).message);
    }
  };

  const rescue = () => {
    const el = document.getElementById("fc-card");
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    el?.focus({ preventScroll: true });
  };

  if (loading)
    return (
      <div className="st" style={{ gap: 12 }} aria-busy="true" aria-label="Loading cards">
        <Skeleton h={20} w={160} />
        <Skeleton h={220} />
        <div className="fx" style={{ gap: 8 }}><Skeleton h={54} /><Skeleton h={54} /></div>
      </div>
    );
  return (
    <div className="gp-stack" style={{ gap: 16, maxWidth: 720 }}>
      <MemoryForecast onRescue={rescue} />
      <ErrorNote>{error || err}</ErrorNote>
      {!card ? (
        <div className="gp-stack" style={{ alignItems: "center", textAlign: "center", gap: 8, padding: "32px 0" }}>
          <Pal state="sleepy" size={72} />
          <h2>All caught up</h2>
          <Empty mood="done" text="No cards due today. Make new ones from your notes." cta="Go to my notes" href="/learn#notes" />
        </div>
      ) : (
        <>
          <span className="gp-dim">{data!.cards.length} due today</span>
          <div id="fc-card">
            <FlipCard
              key={card.id}
              flipped={flip}
              onFlipChange={setFlip}
              width="100%"
              height={260}
              radius={20}
              ariaLabel={flip ? "Flashcard answer — tap or drag to show question" : "Flashcard question — tap or drag to show answer"}
              front={
                <div style={{ height: "100%", padding: 28, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", textAlign: "center", gap: 12 }}>
                  <span className="gp-tag">Question</span>
                  <div style={{ fontSize: "clamp(20px, 5.2vw, 26px)", fontWeight: 600, lineHeight: 1.35, maxWidth: "34ch", overflowY: "auto" }}>
                    {card.front}
                  </div>
                  <span className="gp-note">Tap or drag to flip</span>
                </div>
              }
              back={
                <div style={{ height: "100%", padding: 28, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", textAlign: "center", gap: 12 }}>
                  <span className="gp-tag" style={{ background: "oklch(0.88 0.08 180 / .16)", color: "var(--mint)" }}>Answer</span>
                  <div style={{ fontSize: "clamp(19px, 4.8vw, 24px)", fontWeight: 600, lineHeight: 1.4, maxWidth: "38ch", overflowY: "auto" }}>
                    {card.back}
                  </div>
                  <span className="gp-note">How well did you remember?</span>
                </div>
              }
            />
          </div>
          {flip ? (
            <div style={{ display: "flex", gap: 12 }}>
              <button type="button" className="gp-btn" style={{ flex: 1, minHeight: 54 }} onClick={() => answer("forgot")}>Forgot</button>
              <button type="button" className="gp-btn gp-primary" style={{ flex: 1, minHeight: 54 }} onClick={() => answer("knew")}>Knew it</button>
            </div>
          ) : (
            <span className="gp-note">Pull it from memory first, then flip the card.</span>
          )}
        </>
      )}
    </div>
  );
}
