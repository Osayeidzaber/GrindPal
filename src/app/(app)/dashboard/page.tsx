"use client";
import Link from "next/link";
import StarBorder from "@/components/rb/StarBorder";
import StatusMark from "@/components/rb/StatusMark";
import { useState } from "react";
import { toast } from "sonner";
import { Reveal, RevealItem } from "@/components/gp/reveal";
import { Pal } from "@/components/gp/pal";
import { api, fmtMin, useApi } from "@/lib/client";
import { MorphSurface } from "@/components/cult/morph-surface";
import { AccountChip } from "@/components/gp/account-chip";
import { WeekReview, WrappedAuto } from "@/components/gp/review";
import { nudges } from "@/lib/nudges";
import { addDaysIso } from "@/lib/tonight";
import { CountUp, useSpark } from "@/components/gp/motion";
import { Bar, Dot, ErrorNote, Rows, Skeleton } from "@/components/gp/ui";
import { Tour } from "@/components/gp/tour";
import { SubjectTime } from "@/components/gp/subject-time";
import { PackBag } from "@/components/gp/bag";

type Subj = { id: string; name: string; color: string } | null;
type Item = { kind: "task" | "revision"; taskId?: string; examId?: string; title: string; subject: Subj; minutes: number; reason: string };
type Tonight = { date: string; totalMinutes: number; items: Item[] };
type Game = {
  player: { nickname: string; streak: number; level: number; rank: string; progress: number; coins: number };
  missions: { complete: boolean; claimed: boolean }[];
  study: { subject: { id: string; name: string; color: string }; minutesWeek: number; weeklyTarget: number }[];
  nextUp: { subject: { name: string }; reasons: string[]; suggestedMinutes: number }[];
  weekly: { minutesThisWeek: number; minutesLastWeek: number };
};
type Exams = { exams: { id: string; title: string; exam_date: string; daysLeft: number }[] };
type Subjects = { subjects: { id: string; name: string; color: string; slots: { day_of_week: number; start_time: string }[] }[] };

const dayLabel = (iso: string, opts: Intl.DateTimeFormatOptions) => new Date(`${iso}T12:00:00`).toLocaleDateString("en", opts);

export default function Home() {
  const tonight = useApi<Tonight>("/api/tonight");
  const game = useApi<Game>("/api/game", "POST");
  const exams = useApi<Exams>("/api/exams");
  const subjects = useApi<Subjects>("/api/subjects");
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
  const items = tonight.data?.items ?? [];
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

  const hour = date ? new Date().getHours() : 12;
  const hello = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <Reveal className="gp-grid" style={{ alignItems: "start" }}>
      {/* Main column: the one thing to do now */}
      <RevealItem className="gp-stack" style={{ gridColumn: "span 7", gap: 20 }}>
        <header style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <span className="gp-sub">{date ? dayLabel(date, { weekday: "long", day: "numeric", month: "long" }) : " "}</span>
            <h1 className="gp-display" style={{ marginTop: 2 }}>
              {/* Wait for real data: the built page would otherwise show the build-time greeting. */}
              {date && game.data ? `${hello}, ${game.data.player.nickname}` : "\u00a0"}
            </h1>
          </div>
          <AccountChip />
        </header>

        <Tour />
        <WrappedAuto />
        <div className="db-wrapped">
          <Pal state={next && next.daysLeft <= 3 ? "panic" : left.length ? "grind" : "done"} size={44} />
          <span style={{ flex: 1, minWidth: 0 }}><b>Your week, wrapped</b><span className="gp-sub" style={{ display: "block" }}>Focus, homework and how you stack up against friends.</span></span>
          <WeekReview />
        </div>

        <MorphSurface label="Quick add homework" placeholder="e.g. Maths worksheet p.42" submitLabel="Add homework"
          onSubmit={async (title) => {
            await api("/api/tasks", { method: "POST", body: { tasks: [{ title }] } });
            toast.success("Added. Set its subject and due date in Homework.");
            tonight.reload();
            open.reload();
          }} />

        <section className="gp-hero" aria-label="Tonight">
          {tonight.loading ? (
            <Skeleton h={124} />
          ) : left.length ? (
            <>
              <div>
                <div className="gp-big">
                  {left.length} thing{left.length > 1 ? "s" : ""} tonight
                </div>
                <p className="gp-dim" style={{ marginTop: 8 }}>About {fmtMin(minutesLeft)}. Start with 10 minutes on the first one.</p>
              </div>
              <StarBorder as={Link} href="/tonight" transitionTypes={["gp-fwd"]} theme="light" trailColor="#ffffff" style={{ minHeight: 54, fontSize: 16, width: "100%", textDecoration: "none" }}>
                <span style={{ color: "var(--ink)" }}>Start tonight</span>
              </StarBorder>
            </>
          ) : (
            <>
              <div>
                <div className="gp-big">{items.length ? "All done tonight" : "Nothing planned yet"}</div>
                <p className="gp-dim" style={{ marginTop: 8 }}>
                  {items.length ? "Nice. Anything new from school today?" : "Add what was set at school and we'll plan your evening."}
                </p>
              </div>
              <StarBorder as={Link} href="/diary" transitionTypes={["gp-fwd"]} theme="light" trailColor="#ffffff" style={{ minHeight: 54, fontSize: 16, width: "100%", textDecoration: "none" }}>
                <span style={{ color: "var(--ink)" }}>Add today&apos;s diary</span>
              </StarBorder>
            </>
          )}
        </section>

        <ErrorNote>{tonight.error || err}</ErrorNote>

        {heads.length > 0 && (
          <div className="gp-list gp-reveal" aria-label="Heads up">
            {heads.map((n) => (
              <Link key={n.kind} href={n.href} className="gp-li">
                <Dot color={n.kind === "tomorrow" ? "var(--pink)" : n.kind === "crunch" ? "var(--orange)" : "var(--lav)"} />
                <span style={{ flex: 1, fontSize: 14 }}>{n.text}</span>
                <span style={{ color: "var(--mint)", fontSize: 14, fontWeight: 600, flex: "none" }}>{n.action}</span>
              </Link>
            ))}
          </div>
        )}

        {items.length > 0 && (
          <>
            <div className="gp-sec">
              <h2>Tonight&apos;s list</h2>
              <span className="gp-sub">due in the next 3 days</span>
            </div>
            <div className="gp-list">
              {items.map((i) => {
                const isDone = !!i.taskId && done.has(i.taskId);
                return (
                  <label key={(i.taskId ?? i.examId) + i.title} style={{ opacity: isDone ? 0.55 : 1, transition: "opacity .3s", cursor: i.taskId ? "pointer" : undefined }}>
                    {i.taskId ? (
                      <span style={{ position: "relative", display: "grid", placeItems: "center", width: 30, height: 30, flex: "none" }}>
                        <StatusMark status={isDone ? "done" : "pending"} size={26} />
                        <input type="checkbox" checked={isDone} disabled={isDone} onChange={(e) => tick(i, e.currentTarget.parentElement)} aria-label={`Done: ${i.title}`} style={{ position: "absolute", inset: 0, margin: 0, opacity: 0, cursor: "pointer" }} />
                      </span>
                    ) : (
                      <Link href={`/exam/${i.examId}`} className="gp-tag" style={{ flex: "none" }}>
                        Revise
                      </Link>
                    )}
                    <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 3 }}>
                      <span className="gp-strike" data-done={isDone} style={{ fontWeight: 600, alignSelf: "flex-start" }}>{i.title}</span>
                      <span className="gp-sub" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        {i.subject && <Dot color={i.subject.color} />}
                        {[i.subject?.name, i.reason].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <span className="gp-sub" style={{ flex: "none", fontWeight: 600 }}>{i.minutes}m</span>
                  </label>
                );
              })}
            </div>
          </>
        )}
      </RevealItem>

      {/* Side column: context */}
      <RevealItem className="gp-stack" style={{ gridColumn: "span 5", gap: 20 }}>
        {classes.length > 0 && schoolDay && date && (
          <PackBag day={schoolDay} label={schoolDay === addDaysIso(date, 1) ? "tomorrow" : dayLabel(schoolDay, { weekday: "long" })} lessons={classes} />
        )}

        {exams.loading ? (
          <Skeleton h={72} />
        ) : next ? (
          <Link href={`/exam/${next.id}`} transitionTypes={["gp-fwd"]} className="gp-list" style={{ textDecoration: "none", color: "inherit" }}>
            <div>
              <span className="gp-big" style={{ fontSize: 34, color: next.daysLeft <= 3 ? "var(--pink)" : "var(--text)" }}>
                <CountUp value={next.daysLeft} />
              </span>
              <span style={{ flex: 1, display: "flex", flexDirection: "column", gap: 2 }}>
                <b>{next.daysLeft === 1 ? "day" : "days"} until {next.title}</b>
                <span className="gp-sub">See where to start</span>
              </span>
              <span style={{ color: "var(--mint)", fontWeight: 600 }}>Plan</span>
            </div>
          </Link>
        ) : null}

        <div className="gp-list gp-stats" aria-label="This week">
          <div>
            <b>{game.data ? <CountUp value={game.data.player.streak} /> : "–"}</b>
            <span className="gp-sub">day streak</span>
          </div>
          <div>
            <b>{game.data ? <CountUp value={game.data.weekly.minutesThisWeek} format={fmtMin} /> : "–"}</b>
            <span className="gp-sub">this week</span>
          </div>
          <div>
            <b>{game.data ? fmtMin(game.data.weekly.minutesLastWeek) : "–"}</b>
            <span className="gp-sub">last week</span>
          </div>
        </div>

        {game.data && (
          <Link href="/play" className="gp-list" style={{ textDecoration: "none", color: "inherit" }} aria-label="Level and rewards">
            <div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <b>Level {game.data.player.level} · {game.data.player.rank}</b>
                <span className="gp-sub" style={{ display: "block", marginBottom: 6 }}>
                  {game.data.player.coins} coins
                  {(() => {
                    const ready = game.data.missions.filter((m) => m.complete && !m.claimed).length;
                    return ready ? ` · ${ready} mission${ready > 1 ? "s" : ""} ready to claim` : "";
                  })()}
                </span>
                <Bar percent={game.data.player.progress} />
              </div>
              <span style={{ color: "var(--mint)", fontWeight: 600 }}>Rewards</span>
            </div>
          </Link>
        )}

        {game.data?.nextUp[0] && (
          <Link href="/focus" className="gp-list" style={{ textDecoration: "none", color: "inherit" }}>
            <div>
              <span style={{ flex: 1, display: "flex", flexDirection: "column", gap: 2 }}>
                <b>Study {game.data.nextUp[0].subject.name} next</b>
                <span className="gp-sub">{game.data.nextUp[0].reasons.join(" · ") || "It's had the least time lately."}</span>
              </span>
              <span className="gp-btn" style={{ minHeight: 38, flex: "none" }}>{game.data.nextUp[0].suggestedMinutes} min</span>
            </div>
          </Link>
        )}

        {study.length > 0 && (
          <>
            <div className="gp-sec">
              <h2>Time per subject</h2>
              {study.length > 5 && (
                <button type="button" className="gp-sub" style={{ background: "none", border: 0, color: "var(--mint)", cursor: "pointer", font: "600 13px inherit" }} onClick={() => setAllSubj(!allSubj)}>
                  {allSubj ? "Show fewer" : `All ${study.length}`}
                </button>
              )}
            </div>
            <div className="gp-list">
              {(allSubj ? study : study.slice(0, 5)).map((s) => (
                <div key={s.subject.id} style={{ flexDirection: "column", alignItems: "stretch", gap: 8, minHeight: 0, padding: "14px 16px" }}>
                  <button type="button" className="gp-subtime-row" aria-expanded={editSubj === s.subject.id} onClick={() => setEditSubj(editSubj === s.subject.id ? null : s.subject.id)}>
                    <span style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                      <Dot color={s.subject.color} />
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.subject.name}</span>
                    </span>
                    <span className="gp-sub" style={{ flex: "none", display: "flex", alignItems: "center", gap: 6 }}>
                      {fmtMin(s.minutesWeek)} / {fmtMin(s.weeklyTarget)}
                      <svg aria-hidden viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>
                    </span>
                  </button>
                  <Bar percent={(100 * s.minutesWeek) / maxWeek} color={s.minutesWeek >= s.weeklyTarget ? "var(--mint)" : s.subject.color} />
                  {editSubj === s.subject.id && <SubjectTime id={s.subject.id} target={s.weeklyTarget} onSaved={() => (setEditSubj(null), game.reload())} />}
                </div>
              ))}
            </div>
          </>
        )}
        {game.loading && <Rows n={3} h={44} />}
      </RevealItem>

    </Reveal>
  );
}
