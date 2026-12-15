"use client";
import { MathText } from "@/components/gp/math-text";
import { Pal } from "@/components/gp/pal";
import Image from "next/image";
import { WhyThis } from "@/components/gp/why-this";
import { MicButton } from "@/components/gp/mic";
import Link from "next/link";
import { startTransition, useEffect, useRef, useState, ViewTransition } from "react";
import { api, fmtMin, useApi } from "@/lib/client";
import { itemKey, useTonightOrder } from "@/lib/tonight-order";
import { ReorderList } from "@/components/gp/reorder-list";
import { addDaysIso, pickToMove } from "@/lib/tonight";
import { ErrorNote, Ring, Pending, Skeleton } from "@/components/gp/ui";
import { useSpark } from "@/components/gp/motion";
import StatusMark from "@/components/rb/StatusMark";

type Subj = { id: string | null; name: string; color: string } | null;
type Item = { kind: "task" | "revision"; taskId?: string; examId?: string; title: string; subject: Subj; minutes: number; dueDate?: string | null; reason: string };
type Tonight = { date: string; totalMinutes: number; items: Item[] };
type Note = { id: string; title: string; content: string; created_at: string };
type Quiz = { quizId: string; questions: { question: string; options: string[] }[]; disclaimer: string };
type Step = "start" | "run" | "recall" | "break" | "done";

const recallTitle = (subject: string, date: string) => `Recall · ${subject} · ${date}`;

// Tonight's mode and tally survive a reload for the evening (12h), per tab.
type Saved = { calm: boolean; stats: { minutes: number; done: number }; at: number };
const SAVE = "gp_tonight";
function readSaved(): Saved | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(SAVE) ?? "null") as Saved | null;
    return v && Date.now() - v.at < 12 * 3600_000 ? v : null;
  } catch {
    return null; // server render or private mode
  }
}

export default function TonightMode() {
  const [saved] = useState(readSaved);
  const [calm, setCalm] = useState(saved?.calm ?? false);
  // "I'm overwhelmed": the same plan cut to the 2 most urgent things (rules, /api/tonight?light=1). Nothing is deleted.
  const { data, error, setData } = useApi<Tonight>(calm ? "/api/tonight?light=1" : "/api/tonight");
  const [step, setStepRaw] = useState<Step>("start");
  const [i, setI] = useState(0);
  const order = useTonightOrder(data?.date);
  const [stats, setStats] = useState(saved?.stats ?? { minutes: 0, done: 0 });
  const [err, setErr] = useState<string | null>(null);
  const [moved, setMoved] = useState<string[]>([]);
  useEffect(() => {
    try { sessionStorage.setItem(SAVE, JSON.stringify({ calm, stats, at: Date.now() })); } catch {}
  }, [calm, stats]);
  const overwhelmed = () => setCalm(true);
  // Steps change inside a transition so the card slides like a deck.
  const setStep = (s: Step) => startTransition(() => setStepRaw(s));

  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!data)
    return (
      <div className="st" style={{ gap: 16 }} aria-busy="true" aria-label="Loading tonight">
        <Skeleton h={64} w={260} />
        <Skeleton h={8} />
        <div className="g"><div className="c8"><Skeleton h={420} /></div><div className="c4 st" style={{ gap: 12 }}><Skeleton h={240} /><Skeleton h={140} /></div></div>
      </div>
    );
  const items = order.apply(data.items);
  const item = items[i];

  const lighten = async () => {
    const pick = pickToMove(items, addDaysIso(data.date, 1));
    if (!pick.length) return setMoved(["Nothing can move: everything left is due by tomorrow."]);
    // Each move stands alone: only the ones the server accepted leave tonight's list.
    const results = await Promise.allSettled(pick.map((p) => api(`/api/tasks/${p.taskId}`, { method: "PATCH", body: { planned_for: addDaysIso(data.date, 1) } })));
    const ok = pick.filter((_, k) => results[k].status === "fulfilled");
    setData({ ...data, items: items.filter((x) => !ok.includes(x)) });
    setMoved(ok.map((p) => `${p.title} → tomorrow`));
    const failed = results.find((r): r is PromiseRejectedResult => r.status === "rejected");
    if (failed) setErr(`${pick.length - ok.length} couldn't move: ${(failed.reason as Error).message}`);
  };

  const next = () => {
    if (i + 1 >= items.length) return setStep("done");
    setI(i + 1);
    setStep("break");
  };

  const total = items.reduce((t, x) => t + x.minutes, 0);
  return (
    <div className="st" style={{ gap: 16 }}>
      <div className="head">
        <div className="st" style={{ gap: 4 }}>
          <h1 className="ta"><span>Tonight</span></h1>
          <span className="dm">{items.length ? `${items.length} thing${items.length > 1 ? "s" : ""} · about ${fmtMin(total)}` : "Nothing planned yet"}</span>
        </div>
        <Link href="/dashboard" className="btn" style={{ minHeight: 44 }}>Stop here</Link>
      </div>
      {items.length > 0 && (
        <div className="tn-prog" aria-label={`Task ${Math.min(i + 1, items.length)} of ${items.length}`}>
          {items.map((_, k) => {
            const pct = k < i || step === "done" ? "100%" : k === i ? (step === "recall" ? "90%" : step === "run" ? "60%" : "25%") : "0%";
            return <div key={k} className="bar" style={{ height: 6 }}><i style={{ width: pct, background: "var(--mint)", transition: "width .5s var(--ease)" }} /></div>;
          })}
          <span className="sm dm">{Math.min(i + 1, items.length)} of {items.length}</span>
        </div>
      )}
      <ErrorNote>{err}</ErrorNote>

      <div className="g a">
      <div className="c8 tn-main">
      <ViewTransition key={step + i} enter="gp-deck" exit="gp-deck" default="none">
        <section className="t hero gp-stack" style={{ padding: 28, gap: 20, minHeight: 420, justifyContent: step === "start" ? "center" : undefined }}>
          {step === "start" &&
            (items.length === 0 ? (
              <Empty />
            ) : (
              <>
                <Image src="/pal/grind.svg" alt="" width={84} height={84} />
                <div className="gp-stack" style={{ gap: 8 }}>
                  <span className="lb">First up{items[i]?.subject ? ` · ${items[i].subject!.name}` : ""}</span>
                  <h2 className="gp-big" style={{ fontSize: "clamp(28px, 6vw, 40px)", lineHeight: 1.1, margin: 0 }}>{items[i]?.title}</h2>
                </div>
                <p className="gp-dim" style={{ fontSize: 17, maxWidth: "46ch" }}>
                  One at a time. Start with just 10 minutes; you can stop after that if you want.
                </p>
                {items[i] && <TonightWhy item={items[i]} />}
                {moved.length > 0 && (
                  <p role="status" className="gp-dim" style={{ fontSize: 14 }}>
                    {moved.join(" · ")}
                  </p>
                )}
                <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                  <button type="button" className="gp-btn gp-primary tn-go" onClick={() => setStep("run")}>
                    Start with 10 minutes
                  </button>
                </div>
              </>
            ))}

          {step === "run" && item && (
            <Run
              item={item}
              onDone={(minutes) => {
                setStats((s) => ({ minutes: s.minutes + minutes, done: s.done + 1 }));
                setStep("recall");
              }}
              onError={setErr}
            />
          )}

          {step === "recall" && item && <Recall item={item} date={data.date} onNext={next} />}

          {step === "break" && <Break next={items[i]} onGo={() => setStep("run")} />}

          {step === "done" && (
            <>
              <Image src="/pal/done.svg" alt="" width={96} height={96} />
              <h1 className="gp-big" style={{ fontSize: "clamp(28px, 8vw, 40px)", lineHeight: 1.1 }}>Done for tonight.</h1>
              <p className="gp-dim" style={{ fontSize: 17 }}>
                {stats.done} finished · {fmtMin(stats.minutes)} focused. Your notes come back tomorrow for a quick check.
              </p>
              <Link href="/dashboard" className="gp-btn gp-primary" style={{ alignSelf: "flex-start" }}>
                Back to today
              </Link>
            </>
          )}
        </section>
      </ViewTransition>
      </div>
      <aside className="c4 st tn-side" style={{ gap: 12 }}>
        <section className="t">
          <h2>Up next</h2>
          {step !== "done" && items.slice(i + 1).length > 0 ? (
            <ReorderList
              className="st"
              items={items.slice(i + 1)}
              keyOf={itemKey}
              onReorder={(nextRest) => order.save([...items.slice(0, i + 1), ...nextRest])}
              render={(x, grip) => (
                <div className="row">
                  {grip ?? <StatusMark status="pending" size={20} color="var(--mint)" />}
                  <span style={{ flex: 1, minWidth: 0 }}>{x.title}</span>
                  <span className="sm dm num" style={{ flex: "none", minWidth: 32 }}>{x.minutes}m</span>
                </div>
              )}
            />
          ) : (
            <span className="sm dm">{!items.length ? "Nothing yet. Snap today's diary to fill this in." : step === "done" ? "All finished for tonight." : "This is the last item tonight."}</span>
          )}
          {items.slice(i + 1).length > 1 && step !== "done" && <span className="sm dm">Drag the handle to change the order.</span>}
        </section>
        <section className="t">
          <div className="fx sp"><h2>Too much tonight?</h2><span className="tag">rules, no AI</span></div>
          <p className="sm dm">Moves anything not due tomorrow to the next free evening.</p>
          {moved.length > 0 && <p role="status" className="sm">{moved.join(" · ")}</p>}
          <div className="fx" style={{ gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="btn" onClick={lighten} disabled={!items.length}>Lighten tonight</button>
            <button type="button" className="btn" disabled={!items.length || calm} onClick={() => void overwhelmed()}>I&apos;m overwhelmed</button>
          </div>
          {calm && <div className="fx" style={{ gap: 10, flexWrap: "nowrap" }}><Pal state="love" size={44} /><p role="status" className="sm" style={{ margin: 0 }}>Just these {items.length} tonight, 25 minutes each at most. The rest is still saved and comes back tomorrow. Small steps count.</p></div>}
        </section>
        <section className="t solid" style={{ background: "var(--orange)", flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Image src="/pal/thinking.svg" alt="" width={54} height={54} />
          <p style={{ fontWeight: 600 }}>After each task: a two-minute recall. Pal shows it to you cold next time.</p>
        </section>
        <section className="t">
          <h2>Tonight so far</h2>
          <div className="g" style={{ gap: 8 }}>
            <div className="c6 row" style={{ flexDirection: "column", alignItems: "flex-start", gap: 0 }}><span className="big roll" style={{ fontSize: 24 }}>{fmtMin(stats.minutes)}</span><span className="sm dm">focused</span></div>
            <div className="c6 row" style={{ flexDirection: "column", alignItems: "flex-start", gap: 0 }}><span className="big roll" style={{ fontSize: 24 }}>{stats.done}</span><span className="sm dm">finished</span></div>
          </div>
          <div className="fx sp"><span className="sm dm">Break after each one</span><span className="tag">5 min</span></div>
        </section>
      </aside>
      </div>
    </div>
  );
}

function Empty() {
  return (
    <div className="tn-empty">
      <Image src="/pal/sleepy.svg" alt="" width={96} height={96} />
      <h1 className="gp-big" style={{ fontSize: "clamp(28px, 8vw, 40px)", lineHeight: 1.1 }}>Nothing planned tonight.</h1>
      <p className="gp-dim">Add today&apos;s diary and the plan fills in.</p>
      <Link href="/diary" className="gp-btn gp-primary">
        Add today&apos;s diary
      </Link>
    </div>
  );
}

/** One item with a server-kept focus timer. Leaving the tab sets a gentle title and a "welcome back" note. */
function Run({ item, onDone, onError }: { item: Item; onDone: (minutes: number) => void; onError: (e: string) => void }) {
  const [session, setSession] = useState<{ id: string; started: number } | null>(null);
  const [goal, setGoal] = useState(10);
  const [now, setNow] = useState(0);
  const [away, setAway] = useState(0);
  const [busy, setBusy] = useState(false);
  const hiddenAt = useRef(0);
  const spark = useSpark();
  const btn = useRef<HTMLButtonElement>(null);

  const start = async (minutes: number) => {
    setBusy(true);
    try {
      const r = await api<{ sessionId: string }>("/api/focus", { body: { taskId: item.taskId ?? null, subjectId: item.subject?.id ?? null } });
      setGoal(minutes);
      setSession({ id: r.sessionId, started: Date.now() });
      setNow(Date.now());
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const left = session ? Math.max(0, goal * 60 - Math.floor((now - session.started) / 1000)) : goal * 60;

  useEffect(() => {
    if (!session) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    const base = document.title;
    const vis = () => {
      if (document.hidden) {
        hiddenAt.current = Date.now();
        document.title = "Pal's waiting · GrindPal";
      } else {
        document.title = base;
        const gone = Math.round((Date.now() - hiddenAt.current) / 60000);
        if (gone >= 1) setAway(gone);
      }
    };
    document.addEventListener("visibilitychange", vis);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", vis);
      document.title = base;
    };
  }, [session]);

  const finish = async () => {
    if (!session) return;
    setBusy(true);
    spark(btn.current);
    try {
      const r = await api<{ minutes: number }>(`/api/focus/${session.id}/stop`, { method: "POST" });
      if (item.taskId) await api(`/api/tasks/${item.taskId}`, { method: "PATCH", body: { status: "done" } });
      onDone(r.minutes);
    } catch (e) {
      onError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 16, alignItems: "flex-start" }}>
        <div className="gp-stack" style={{ gap: 8 }}>
          {item.subject && <span className="gp-tag" style={{ alignSelf: "flex-start" }}>{item.subject.name}</span>}
          <h1 style={{ fontSize: 34, lineHeight: 1.15 }}>{item.title}</h1>
          <p className="gp-dim">{item.reason}</p>
          <TonightWhy item={item} />
        </div>
        <Image src="/pal/focus.svg" alt="" width={72} height={72} />
      </div>
      {away > 0 && (
        <p role="status" className="gp-row" style={{ minHeight: 44 }}>
          Welcome back. You were away {away} min, and the timer kept going.
        </p>
      )}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 28, flexWrap: "wrap" }}>
        <Ring percent={session ? 100 - (100 * left) / (goal * 60) : 0} size={168} stroke={12}>
          <span className="gp-big" style={{ fontSize: "clamp(28px, 8vw, 40px)", lineHeight: 1.1 }} role="timer">
            {String(Math.floor(left / 60)).padStart(2, "0")}:{String(left % 60).padStart(2, "0")}
          </span>
        </Ring>
        <div className="gp-stack" style={{ flex: "1 1 220px" }}>
          {!session ? (
            <>
              <button type="button" className="gp-btn gp-primary" style={{ minHeight: 54 }} disabled={busy} onClick={() => start(10)}>
                Just 10 minutes
              </button>
              <button type="button" className="gp-btn" disabled={busy} onClick={() => start(item.minutes)}>
                Full {item.minutes} min
              </button>
            </>
          ) : (
            <>
              <p className="gp-dim">{left === 0 ? "Time's up. Keep going or mark it done." : "Stay on this tab; Pal is keeping time."}</p>
              <span style={{ position: "relative", display: "grid" }}>
                <button ref={btn} type="button" className="gp-btn gp-primary" style={{ minHeight: 54 }} disabled={busy} onClick={finish}>
                  {busy ? "Saving…" : item.taskId ? "Done with this" : "Finish revision"}
                </button>
              </span>
            </>
          )}
        </div>
      </div>
    </>
  );
}

/** Active recall: the "2-minute test" (no AI), plus an optional 3-question AI check. */
function Recall({ item, date, onNext }: { item: Item; date: string; onNext: () => void }) {
  const subject = item.subject?.name ?? "General";
  const notes = useApi<{ notes: Note[] }>(item.subject?.id ? `/api/notes?subject=${item.subject.id}` : "/api/notes");
  const [text, setText] = useState("");
  const [cold, setCold] = useState<"got" | "forgot" | null>(null);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [score, setScore] = useState<{ percent: number; weakTopics: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Yesterday's (or older) note for this subject, shown cold.
  const old = notes.data?.notes.find((n) => n.title.startsWith(`Recall · ${subject} · `) && !n.title.endsWith(date));

  const save = async () => {
    setBusy(true);
    try {
      if (text.trim()) await api("/api/notes", { body: { title: recallTitle(subject, date), content: text.trim(), subject_id: item.subject?.id ?? null } });
      onNext();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };

  const startQuiz = async () => {
    setBusy(true);
    setErr(null);
    try {
      const z = await api<Quiz>("/api/quiz", { body: { subjectId: item.subject?.id ?? undefined, topics: [], mode: "normal", count: 3 } });
      setQuiz(z);
      setAnswers(z.questions.map(() => null));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const submitQuiz = async () => {
    if (!quiz) return;
    setBusy(true);
    try {
      setScore(await api<{ percent: number; weakTopics: string[] }>(`/api/quiz/${quiz.quizId}/submit`, { body: { answers } }));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 16 }}>
        <div className="gp-stack" style={{ gap: 8 }}>
          <h1 style={{ fontSize: 32 }}>Two-minute check</h1>
          <p className="gp-dim">Rereading feels like learning. Pulling it out of your head is what makes it stick.</p>
        </div>
        <Image src="/pal/thinking.svg" alt="" width={72} height={72} />
      </div>
      <ErrorNote>{err}</ErrorNote>

      {old && cold === null && (
        <div className="gp-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 12, padding: 16 }}>
          <b>From last time: can you still explain these without looking?</b>
          <p style={{ whiteSpace: "pre-line" }}>{old.content}</p>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="gp-btn" style={{ minHeight: 44 }} onClick={() => setCold("forgot")}>Not really</button>
            <button type="button" className="gp-btn" style={{ minHeight: 44 }} onClick={() => setCold("got")}>Yes, got it</button>
          </div>
        </div>
      )}
      {cold && (
        <p role="status" className="gp-dim">
          {cold === "got" ? "Nice, that one has stuck." : "That's useful to know. Make it the first thing you look at next time."}
        </p>
      )}

      <label className="gp-label">
        Close your notes. Write the 3 things from {item.subject ? subject : "this task"} you&apos;re most likely to forget.
        <textarea className="gp-input" style={{ minHeight: 110 }} maxLength={600} value={text} onChange={(e) => setText(e.target.value)} placeholder={"1.\n2.\n3."} />
      </label>
      <MicButton label="Say them instead" onText={(t) => setText((x) => (x.trim() ? `${x.trimEnd()}\n${t}` : t))} />

      {!quiz ? (
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <button type="button" className="gp-btn gp-primary" disabled={busy} onClick={save}>
            {text.trim() ? "Save and continue" : "Skip and continue"}
          </button>
          {busy ? (
            <Pending label="Writing 3 questions…" />
          ) : (
            <button type="button" className="gp-btn" disabled={!item.subject?.id} onClick={startQuiz}>
              Quick 3-question check (AI)
            </button>
          )}
        </div>
      ) : (
        <div className="gp-stack">
          {quiz.questions.map((q, qi) => (
            <fieldset key={qi} className="gp-stack" style={{ border: 0, padding: 0, margin: 0, gap: 8 }}>
              <legend style={{ fontWeight: 600, marginBottom: 8 }}><MathText>{q.question}</MathText></legend>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 8 }}>
                {q.options.map((o, oi) => (
                  <button key={oi} type="button" className="gp-btn" disabled={!!score} aria-pressed={answers[qi] === oi} style={{ justifyContent: "flex-start", borderColor: answers[qi] === oi ? "var(--mint)" : undefined }} onClick={() => setAnswers(answers.map((a, k) => (k === qi ? oi : a)))}>
                    <MathText>{o}</MathText>
                  </button>
                ))}
              </div>
            </fieldset>
          ))}
          {score ? (
            <>
              <p role="status" style={{ fontWeight: 600 }}>
                {score.percent}%{score.weakTopics.length ? ` · revisit: ${score.weakTopics.join(", ")}` : " · all solid"}
              </p>
              <button type="button" className="gp-btn gp-primary" style={{ alignSelf: "flex-start" }} disabled={busy} onClick={save}>
                Continue
              </button>
            </>
          ) : (
            <button type="button" className="gp-btn gp-primary" style={{ alignSelf: "flex-start" }} disabled={busy || answers.some((a) => a === null)} onClick={submitQuiz}>
              Check answers
            </button>
          )}
          <span className="gp-note">{quiz.disclaimer}</span>
        </div>
      )}
    </>
  );
}

function Break({ next, onGo }: { next?: Item; onGo: () => void }) {
  const [left, setLeft] = useState(300);
  useEffect(() => {
    const t = setTimeout(() => setLeft((l) => Math.max(0, l - 1)), 1000);
    return () => clearTimeout(t);
  }, [left]);
  return (
    <>
      <Image src="/pal/sleepy.svg" alt="" width={84} height={84} />
      <h1 className="gp-big" style={{ fontSize: "clamp(28px, 8vw, 40px)", lineHeight: 1.1 }}>Short break.</h1>
      <p className="gp-dim" style={{ fontSize: 17 }}>
        Stand up, drink some water. {String(Math.floor(left / 60))}:{String(left % 60).padStart(2, "0")} left.
      </p>
      {next && <p>Next: <b>{next.title}</b></p>}
      <button type="button" className="gp-btn gp-primary" style={{ alignSelf: "flex-start" }} onClick={onGo}>
        {left === 0 ? "Start next" : "Skip break"}
      </button>
    </>
  );
}

/** "Why this?" for a plan item: the plan is built by rules (due dates + estimates), never AI. */
function TonightWhy({ item }: { item: Item }) {
  return (
    <WhyThis
      method="rules"
      steps={item.kind === "revision"
        ? [item.reason, "Every upcoming exam gets a short revision slot after tonight's homework.", `${item.minutes} minutes, so it fits without crowding the rest.`]
        : [item.reason, "Tonight's list is sorted by due date: overdue first, then today, tomorrow and later.", `${item.minutes} minutes, from the estimate made when it was added (30 if there wasn't one).`]}
      limits="The plan only knows the dates and times you've given it. Move or skip anything that doesn't fit your night."
    />
  );
}
