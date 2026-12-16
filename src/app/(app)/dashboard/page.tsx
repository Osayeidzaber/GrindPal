"use client";
import { SetupChecklist } from "@/components/gp/setup-checklist";
import Link from "next/link";
import { dueFromText } from "@/lib/due-words";
import { ExamModeBanner, usePersona } from "@/components/gp/shaped";
import { NextUpCard, type NextUp } from "@/components/gp/next-up";
import StatusMark from "@/components/rb/StatusMark";
import { useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { Pal } from "@/components/gp/pal";
import { api, fmtMin, useApi } from "@/lib/client";
import { PullRefresh } from "@/components/gp/pull-refresh";
import { AccountChip } from "@/components/gp/account-chip";
import { WeekReview, WrappedAuto } from "@/components/gp/review";
import { nudges } from "@/lib/nudges";
import { addDaysIso } from "@/lib/tonight";
import { itemKey, useTonightOrder } from "@/lib/tonight-order";
import { ReorderList } from "@/components/gp/reorder-list";
import { CountUp, useSpark } from "@/components/gp/motion";
import { Bar, ErrorNote, Rows, Skeleton } from "@/components/gp/ui";
import { MicButton } from "@/components/gp/mic";
import { SubjectTime } from "@/components/gp/subject-time";
import { PackBag } from "@/components/gp/bag";
import { Calm } from "@/components/gp/calm";

type Subj = { id: string; name: string; color: string } | null;
type Item = { kind: "task" | "revision"; taskId?: string; examId?: string; title: string; subject: Subj; minutes: number; reason: string };
type Tonight = { date: string; totalMinutes: number; items: Item[] };
type Game = {
  player: { nickname: string; streak: number; level: number; rank: string; progress: number; coins: number };
  missions: { complete: boolean; claimed: boolean }[];
  study: { subject: { id: string; name: string; color: string }; minutesWeek: number; weeklyTarget: number }[];
  nextUp: NextUp[];
  weekly: { minutesThisWeek: number; minutesLastWeek: number };
  todayCounts?: { cardsReviewed: number; minutes: number; tasksDone: number };
};
type Exams = { exams: { id: string; title: string; exam_date: string; daysLeft: number }[] };
type Subjects = { subjects: { id: string; name: string; color: string; slots: { day_of_week: number; start_time: string }[] }[] };

const dayLabel = (iso: string, opts: Intl.DateTimeFormatOptions) => new Date(`${iso}T12:00:00`).toLocaleDateString("en", opts);

const noSub = () => () => {};

export default function Home() {
  const tonight = useApi<Tonight>("/api/tonight");
  const me = useApi<{ demo?: boolean; demoCopy?: boolean }>("/api/me");
  const game = useApi<Game>("/api/game", "POST");
  const exams = useApi<Exams>("/api/exams");
  const subjects = useApi<Subjects>("/api/subjects");
  const persona = usePersona();
  const on = persona.data?.on ?? {};
  // Rule: in exam mode or when behind, "what to study next" jumps to the top of Today.
  const nextFirst = !!(on.exam_mode || on.behind);
  const open = useApi<{ tasks: { due_date: string | null }[] }>("/api/tasks?status=open");
  const [done, setDone] = useState<Set<string>>(new Set());
  const [err, setErr] = useState<string | null>(null);
  const [allSubj, setAllSubj] = useState(false);
  const [editSubj, setEditSubj] = useState<string | null>(null);
  const spark = useSpark();

  const mark = (id: string, on: boolean) =>
    setDone((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });

  // Optimistic tick with an undo toast; rolls back if the server says no.
  const tick = async (item: Item, el: HTMLElement | null) => {
    const id = item.taskId!;
    spark(el);
    mark(id, true);
    toast.success(`Done: ${item.title.length > 32 ? item.title.slice(0, 32) + "…" : item.title}`, { action: { label: "Undo", onClick: () => revert(item) }, duration: 4500 });
    try {
      await api(`/api/tasks/${id}`, { method: "PATCH", body: { status: "done" } });
    } catch (e) {
      mark(id, false);
      setErr((e as Error).message);
    }
  };
  const revert = async (item: Item) => {
    if (!item.taskId) return;
    const id = item.taskId;
    mark(id, false);
    try {
      await api(`/api/tasks/${id}`, { method: "PATCH", body: { status: "todo" } });
    } catch (e) {
      mark(id, true);
      setErr((e as Error).message);
    }
  };

  const date = tonight.data?.date;
  const order = useTonightOrder(tonight.data?.date);
  const items = order.apply(tonight.data?.items ?? []);
  const left = items.filter((i) => !(i.taskId && done.has(i.taskId)));
  const minutesLeft = left.reduce((s, i) => s + i.minutes, 0);
  const next = exams.data?.exams.find((e) => e.daysLeft >= 0);
  const study = game.data?.study ?? [];
  const heads = date && open.data && game.data ? nudges({ tomorrow: addDaysIso(date, 1), openTasks: open.data.tasks, study }) : [];
  const maxWeek = Math.max(1, ...study.map((s) => Math.max(s.minutesWeek, s.weeklyTarget)));

  // Next school day's classes (skips the weekend): what to pack, and what tonight's homework is for.
  const all = subjects.data?.subjects ?? [];
  const classesOn = (iso: string) => {
    const dow = new Date(`${iso}T12:00:00`).getDay();
    return all.flatMap((s) => s.slots.filter((x) => x.day_of_week === dow).map((x) => ({ ...s, at: x.start_time.slice(0, 5) }))).sort((a, b) => a.at.localeCompare(b.at));
  };
  const schoolDay = date ? [1, 2, 3, 4, 5, 6, 7].map((n) => addDaysIso(date, n)).find((d) => classesOn(d).length) : undefined;
  const classes = schoolDay ? classesOn(schoolDay) : [];

  const clock = useSyncExternalStore(noSub, () => new Date().getHours(), () => -1); // -1 on the server and while hydrating
  const hour = date && clock >= 0 ? clock : 12;
  const hello = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  const doneCount = items.filter((i) => i.taskId && done.has(i.taskId)).length;
  const ringOff = 283 - (283 * (items.length ? doneCount / items.length : 0));
  const pal = next && next.daysLeft <= 3 ? "panic" : left.length ? "grind" : "done";
  const weekday = date ? new Date(`${date}T12:00:00`).getDay() : -1;
  const showRecap = weekday === 0 || weekday === 1; // the weekly recap only matters at the turn of the week

  // Today's goal: one path, one main action. It renders as soon as tonight's plan loads.
  const reviewed = (game.data?.todayCounts?.cardsReviewed ?? 0) >= 10;
  const steps = [
    { k: "setup", label: "Set up subjects", done: subjects.data ? all.length > 0 : true, href: "/setup", cta: "Scan your timetable", why: "So due dates land on the right lessons." },
    { k: "diary", label: "Add today's homework", done: items.length > 0 || (open.data?.tasks.length ?? 0) > 0, href: "/diary", cta: "Snap today's diary", why: "Take a photo or type it. Pal turns it into tonight's plan." },
    { k: "tonight", label: "Do tonight's plan", done: items.length > 0 && left.length === 0, href: "/tonight", cta: left.length ? `Start tonight (${left.length} left)` : "Start tonight", why: left.length ? `About ${fmtMin(minutesLeft)}. Start with just 10 minutes.` : "One task at a time, with breaks." },
    { k: "review", label: "Review flashcards (10 min)", done: reviewed, href: "/learn", cta: "Review flashcards", why: "Ten minutes of recall makes tonight stick." },
  ];
  const nowStep = steps.findIndex((x) => !x.done);
  const allDone = nowStep === -1;
  const cur = steps[allDone ? 3 : nowStep];

  const examTile = exams.loading || !next || !(on.exam_mode && persona.data?.facts.nextExam);
  const nextTile = !nextFirst && !!game.data?.nextUp[0];
  const showPack = classes.length > 0 && !!schoolDay && !!date;

  return (
    <div className="st" style={{ gap: 24 }}>
      <WrappedAuto />
      <PullRefresh onRefresh={() => (tonight.reload(), game.reload(), exams.reload(), open.reload())} />
      <header className="db-head">
        <span className="db-pal" aria-hidden><Pal state={hour < 12 ? "welcome" : hour < 18 ? "idle" : "sleepy"} size={56} /></span>
        <div className="st" style={{ gap: 4, minWidth: 0, flex: 1 }}>
          <span className="dm sm">{date ? dayLabel(date, { weekday: "long", day: "numeric", month: "long" }) : "\u00a0"}</span>
          {/* Wait for real data: the built page would otherwise show the build-time greeting. */}
          <h1 className="db-hello">{date && game.data ? `${hello}, ${game.data.player.nickname}` : <>{"\u00a0"}<span className="sr-only">Today</span></>}</h1>
        </div>
        <AccountChip />
      </header>
      {/* One calm block: exam mode, the rules shaping Today, what to study next and the day's goal, read top to bottom. */}
      {me.data?.demo && (
        <div className="t fx sp db-demo" role="note">
          <span className="st" style={{ gap: 2 }}><b>{me.data.demoCopy ? "You're in your own demo copy" : "You're in the shared demo"}</b><span className="sm dm">{me.data.demoCopy ? "Add, tick and change anything: nobody else sees it, and it's deleted after a day." : "Other visitors use it too, so account settings are locked. Make a free account to keep your own."}</span></span>
          <Link href="/parent-view" className="btn">View as parent</Link>
        </div>
      )}
      <SetupChecklist />
      <div className="db-top">
        {on.exam_mode && persona.data?.facts.nextExam && <ExamModeBanner exam={persona.data.facts.nextExam} examId={next?.id} href={next ? `/exam/${next.id}` : undefined} />}
        {nextFirst && game.data?.nextUp[0] && <NextUpCard list={game.data.nextUp} examId={next?.id} />}
        {tonight.loading || !date ? (
          <div className="t goal-strip" aria-hidden><Skeleton h={64} /></div>
        ) : (
          <section className="t goal-strip" aria-label="Today's goal">
            <div className="st" style={{ gap: 4, flex: "1 1 260px", minWidth: 0 }}>
              <span className="lb">{allDone ? "Today's goal · done" : `Today's goal · step ${nowStep + 1} of 4 (${nowStep} done)`}</span>
              <b style={{ fontSize: 18 }}>{allDone ? "All four done. Nice work." : cur.label}<span className="sm dm" style={{ fontWeight: 400 }}> · {allDone ? "Rest, or get ahead on tomorrow." : cur.why}</span></b>
              <ol className="goal-bar" aria-label="Your path today">
                {steps.map((x, i) => (
                  <li key={x.k} data-state={x.done ? "done" : i === nowStep ? "now" : "next"}>
                    <Link href={x.href} aria-current={i === nowStep ? "step" : undefined} title={x.label} aria-label={`${i + 1}. ${x.label}${x.done ? " (done)" : ""}`} />
                  </li>
                ))}
              </ol>
            </div>
            {!allDone && <Link href={cur.href} className={nextFirst && game.data?.nextUp[0] ? "btn" : "btn pri"} style={{ minHeight: 48, flex: "none" }}>{cur.cta}</Link>}
          </section>
        )}
      </div>
      <ErrorNote>{tonight.error || err}</ErrorNote>

      <div className="g a db-bento" style={{ gap: 16 }}>
        <section className="t db-hero b-tonight" aria-label="Tonight">
          <div className="st" style={{ flex: 1, gap: 12, minWidth: 0 }}>
            <div className="db-card-head">
              <div className="st" style={{ gap: 4, minWidth: 0 }}>
                <h2>Tonight</h2>
                {!tonight.loading && items.length > 0 && (
                  <span className="sm dm">{left.length ? <><b>{left.length} thing{left.length > 1 ? "s" : ""}</b> · about <b>{fmtMin(minutesLeft)}</b> · start with just 10 minutes{minutesLeft > 90 && <> · <Link href="/schedule" style={{ color: "var(--orange)" }}>over a 1h 30m night: spread it out</Link></>}</> : "All done tonight. Anything new from school today?"}</span>
                )}
              </div>
              {left.length >= 2 && <Calm first={left[0] ? { title: left[0].title, minutes: left[0].minutes } : undefined} minutes={minutesLeft} />}
            </div>
            {tonight.loading ? (
              <Skeleton h={124} />
            ) : items.length ? (
              <>
                <ReorderList
                  className="st"
                  items={items}
                  keyOf={itemKey}
                  onReorder={order.save}
                  render={(i, grip) => {
                    const isDone = !!i.taskId && done.has(i.taskId);
                    return (
                      <label className="row" style={{ minHeight: 44, cursor: i.taskId ? "pointer" : undefined }}>
                        {grip}
                        {i.taskId ? (
                          <span style={{ position: "relative", display: "grid", placeItems: "center", width: 26, height: 26, flex: "none" }}>
                            <StatusMark status={isDone ? "done" : "pending"} size={22} />
                            <input type="checkbox" checked={isDone} onChange={(e) => (e.currentTarget.checked ? tick(i, e.currentTarget.parentElement) : revert(i))} aria-label={isDone ? `Not done: ${i.title}` : `Done: ${i.title}`} style={{ position: "absolute", inset: 0, margin: 0, opacity: 0, cursor: "pointer" }} />
                          </span>
                        ) : (
                          <Link href={`/exam/${i.examId}`} className="tag" style={{ flex: "none", color: "var(--mint)" }}>Revise</Link>
                        )}
                        <span className="dot" style={{ background: i.subject?.color ?? "var(--dim)" }} />
                        <span className="st" style={{ flex: 1, minWidth: 0, gap: 0 }}>
                          <span className={isDone ? "done" : undefined}>{i.title}</span>
                          <span className="sm dm">{[i.subject?.name, i.reason].filter(Boolean).join(" · ")}</span>
                        </span>
                        <span className="tag" style={{ flex: "none" }}>{i.minutes}m</span>
                      </label>
                    );
                  }}
                />
              </>
            ) : (
              <p className="dm">Nothing planned yet. Your list for tonight shows up here once you add today&apos;s homework.</p>
            )}
          </div>
          <div className="st db-ring">
            {items.length > 0 && (
              <div className="db-ring-stack">
                <svg className="gp-ring" width="130" height="130" viewBox="0 0 100 100" aria-hidden>
                  <circle cx="50" cy="50" r="45" fill="none" stroke="var(--raised)" strokeWidth="8" />
                  <circle cx="50" cy="50" r="45" fill="none" stroke="var(--mint)" strokeWidth="8" strokeLinecap="round" strokeDashoffset={ringOff} style={{ transition: "stroke-dashoffset .6s var(--ease)" }} />
                </svg>
                <div className="db-ring-label">
                  <span className="big" style={{ fontSize: 28 }}>{doneCount}/{items.length}</span>
                  <span className="sm dm">done</span>
                </div>
              </div>
            )}
            <Pal state={items.length ? pal : "sleepy"} size={items.length ? 84 : 110} />
          </div>
        </section>
        {exams.loading ? (
          <div className="b-exam"><Skeleton h={80} /></div>
        ) : next && !(on.exam_mode && persona.data?.facts.nextExam) ? (
          <Link className="t solid b-exam" style={{ viewTransitionName: `exam-${next.id}`, background: next.daysLeft <= 3 ? "var(--pink)" : "var(--orange)", flexDirection: "row", alignItems: "center", gap: 16 }} href={`/exam/${next.id}`} transitionTypes={["gp-fwd"]}>
            <span className="big" style={{ fontSize: 44 }}><CountUp value={next.daysLeft} /></span>
            <div className="st" style={{ gap: 0, flex: 1 }}><b>{next.daysLeft === 1 ? "day" : "days"} until {next.title}</b><span className="sm dm">See where to start</span></div>
          </Link>
        ) : !next ? (
          <Link className="t b-exam" href="/exams" style={{ color: "var(--text)" }}><b>No exams yet</b><span className="sm dm">Add one and Pal plans the revision.</span></Link>
        ) : null}
        <div className={`t solid ${examTile ? "b-half" : "b-side"}`} style={{ background: "var(--lav)", flexDirection: "row", alignItems: "center", gap: 16 }}>
          <span className="big roll" style={{ fontSize: 40 }}>{game.data ? <CountUp value={game.data.player.streak} /> : "–"}</span>
          <div className="st" style={{ gap: 0 }}><b>day streak</b><span className="sm dm">{game.data?.player.streak ? "Study today to keep it." : "Study 10 minutes to start one."}</span></div>
        </div>
        {game.data && (() => {
          const ready = game.data.missions.filter((m) => m.complete && !m.claimed).length;
          return (
            <Link className={`t ${examTile ? "b-half" : "b-side"}`} href="/play" style={{ color: "var(--text)" }} aria-label="Level and rewards">
              <div className="fx sp"><b>Level {game.data.player.level}</b>{ready > 0 && <span className="sm" style={{ color: "var(--mint)" }}>{ready} reward{ready > 1 ? "s" : ""} to collect</span>}</div>
              <Bar percent={game.data.player.progress} color="var(--pink)" />
              <span className="sm dm">{game.data.player.coins} coins · Pal &amp; rewards</span>
            </Link>
          );
        })()}
        <section className={`t ${nextTile ? "b-time" : "b-time1"}`}>
          <div className="fx sp">
            <h2>Time per subject</h2>
            {study.length > 5 && <button type="button" className="copy" style={{ minHeight: 44 }} onClick={() => setAllSubj(!allSubj)}>{allSubj ? "Fewer" : `All ${study.length}`}</button>}
          </div>
          <span className="sm dm">{game.data ? `${fmtMin(game.data.weekly.minutesThisWeek)} this week · ${fmtMin(game.data.weekly.minutesLastWeek)} last week` : "\u00a0"}</span>
          {game.loading && <Rows n={3} h={36} />}
          <div className="st" style={{ gap: 8 }}>
            {(allSubj ? study : study.slice(0, 5)).map((s) => (
              <div key={s.subject.id} className="st" style={{ gap: 4 }}>
                <button type="button" className="gp-subtime-row fx sp sm" style={{ minHeight: 36 }} aria-expanded={editSubj === s.subject.id} onClick={() => setEditSubj(editSubj === s.subject.id ? null : s.subject.id)}>
                  <span className="fx"><span className="dot" style={{ background: s.subject.color }} />{s.subject.name}</span>
                  <span className="dm">{fmtMin(s.minutesWeek)} / {fmtMin(s.weeklyTarget)}</span>
                </button>
                <Bar percent={(100 * s.minutesWeek) / maxWeek} color={s.minutesWeek >= s.weeklyTarget ? "var(--mint)" : s.subject.color} />
                {editSubj === s.subject.id && <SubjectTime id={s.subject.id} target={s.weeklyTarget} onSaved={() => (setEditSubj(null), game.reload())} />}
              </div>
            ))}
            {!game.loading && !study.length && <span className="sm dm">Add subjects to track your time.</span>}
          </div>
        </section>
        <section className="t b-heads">
          <h2>Heads up</h2>
          <div className="st alist">
            {heads.map((n) => (
              <Link key={n.kind} href={n.href} className="row" style={{ alignItems: "flex-start", minHeight: 44, padding: 12, color: "var(--text)" }}>
                <span className="dot" style={{ background: n.kind === "tomorrow" ? "var(--pink)" : n.kind === "crunch" ? "var(--orange)" : "var(--lav)", marginTop: 4 }} />
                <span className="sm" style={{ flex: 1 }}>{n.text} <b>{n.action}</b></span>
              </Link>
            ))}
            {!heads.length && <span className="sm dm">Nothing to worry about. Nice.</span>}
          </div>
          <Link href="/schedule" className="sm" style={{ marginTop: "auto", minHeight: 44, display: "flex", alignItems: "center" }}>See the week</Link>
        </section>
        <section className="t b-type">
          <h2>Type it instead</h2>
          <span className="sm dm">No diary photo? Add homework here.</span>
          <QuickAdd subjects={all} today={date} onAdded={() => (tonight.reload(), open.reload())} />
        </section>
        {!nextFirst && game.data?.nextUp[0] && <NextUpCard list={game.data.nextUp} examId={next?.id} />}
        {classes.length > 0 && schoolDay && date && (
          <div className={`t db-row ${showRecap ? "b-pack" : "b-full"}`}>
            <PackBag day={schoolDay} label={schoolDay === addDaysIso(date, 1) ? "tomorrow" : dayLabel(schoolDay, { weekday: "long" })} lessons={classes} />
          </div>
        )}
        {showRecap && (
          <section className={`t ${showPack ? "b-wrap" : "b-full"}`} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <span className="st" style={{ flex: 1, gap: 0, minWidth: 0 }}><b>Your week, wrapped</b><span className="sm dm">Focus, homework and how you stack up.</span></span>
            <WeekReview />
          </section>
        )}
      </div>
    </div>
  );
}

/** Type homework in, with its subject picked from chips, so there's nothing left to fill in later. */
function QuickAdd({ subjects, onAdded, today }: { subjects: { id: string; name: string; color: string }[]; onAdded: () => void; today?: string }) {
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const add = async () => {
    if (!title.trim()) return;
    setBusy(true);
    try {
      // "…due tmrw" / "…by Fri" set the date; nothing said means tonight (that's what this box is for).
      const day = today ?? new Date().toLocaleDateString("en-CA");
      const t = dueFromText(title.trim(), day);
      await api("/api/tasks", { method: "POST", body: { tasks: [{ title: t.title, due_date: t.due, ...(subject ? { subject_id: subject } : {}) }] } });
      const when = t.due === day ? "tonight's plan" : `your work for ${new Date(`${t.due}T12:00:00`).toLocaleDateString("en", { weekday: "long" })}`;
      toast.success(subject ? `Added to ${when}` : `Added to ${when}. Pick its subject in My work.`);
      setTitle("");
      onAdded();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="st" style={{ gap: 8 }} onSubmit={(e) => (e.preventDefault(), add())}>
      <div className="fx" style={{ gap: 8, flexWrap: "nowrap" }}>
        <input className="in" style={{ flex: 1, minWidth: 0 }} aria-label="Homework" placeholder="e.g. Maths worksheet p.42" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
        <MicButton icon label="Say the homework" onText={(t) => setTitle((x) => `${x.trimEnd()} ${t}`.trim())} />
      </div>
      {subjects.length > 0 && (
        <div className="fx" style={{ gap: 8 }} role="radiogroup" aria-label="Subject">
          {subjects.slice(0, 8).map((s) => (
            <button key={s.id} type="button" role="radio" aria-checked={subject === s.id} className="tag" style={{ border: 0, cursor: "pointer", minHeight: 32, background: subject === s.id ? "var(--text)" : "var(--raised)", color: subject === s.id ? "var(--ink)" : "var(--text)" }} onClick={() => setSubject(subject === s.id ? null : s.id)}>
              <span className="dot" style={{ background: s.color }} />{s.name}
            </button>
          ))}
        </div>
      )}
      <button className="btn" disabled={busy || !title.trim()}>{busy ? "Adding…" : "Add homework"}</button>
    </form>
  );
}
