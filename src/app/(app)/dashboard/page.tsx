"use client";
import Image from "next/image";
import Link from "next/link";
import { api, fmtMin, useApi } from "@/lib/client";
import { Bar, Dot, ErrorNote, Rows, Skeleton } from "@/components/gp/ui";
import { useState } from "react";

type Subj = { id: string; name: string; color: string } | null;
type Tonight = { date: string; totalMinutes: number; items: { kind: "task" | "revision"; taskId?: string; examId?: string; title: string; subject: Subj; start: string; end: string; minutes: number; reason: string }[] };
type Game = {
  player: { nickname: string; streak: number };
  study: { subject: { id: string; name: string; color: string }; minutesWeek: number; weeklyTarget: number }[];
  nextUp: { subject: { name: string }; reasons: string[]; suggestedMinutes: number }[];
  weekly: { minutesThisWeek: number; minutesLastWeek: number };
};
type Exams = { exams: { id: string; title: string; exam_date: string; daysLeft: number }[] };

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Morning" : h < 18 ? "Afternoon" : "Evening";
};

export default function Home() {
  const tonight = useApi<Tonight>("/api/tonight");
  const game = useApi<Game>("/api/game");
  const exams = useApi<Exams>("/api/exams");
  const [done, setDone] = useState<Set<string>>(new Set());
  const [err, setErr] = useState<string | null>(null);

  // Optimistic: tick immediately, roll back if the server says no.
  const tick = async (id: string) => {
    setDone((s) => new Set(s).add(id));
    try {
      await api(`/api/tasks/${id}`, { method: "PATCH", body: { status: "done" } });
    } catch (e) {
      setDone((s) => {
        const n = new Set(s);
        n.delete(id);
        return n;
      });
      setErr((e as Error).message);
    }
  };

  const next = exams.data?.exams.find((e) => e.daysLeft >= 0);
  const items = tonight.data?.items ?? [];
  const left = items.filter((i) => !(i.taskId && done.has(i.taskId)));
  const study = game.data?.study ?? [];
  const maxWeek = Math.max(1, ...study.map((s) => Math.max(s.minutesWeek, s.weeklyTarget)));

  return (
    <>
      <section className="gp-grid" style={{ alignItems: "stretch" }}>
        <div style={{ gridColumn: "span 8", display: "flex", flexDirection: "column", justifyContent: "center", gap: 18, padding: "12px 4px" }}>
          <Image src={`/pal/${next && next.daysLeft <= 3 ? "panic" : left.length ? "grind" : "done"}.svg`} alt="" width={88} height={88} />
          <h1 className="gp-big" style={{ fontSize: "clamp(40px, 5vw, 60px)" }}>
            {game.data ? `${greeting()}, ${game.data.player.nickname}.` : "Hi."}
            <br />
            {tonight.loading ? "Planning tonight…" : left.length ? <>{left.length} thing{left.length > 1 ? "s" : ""} tonight.</> : "Nothing left tonight."}
          </h1>
          <p className="gp-dim" style={{ fontSize: 17 }}>
            {tonight.data && left.length ? `About ${fmtMin(left.reduce((s, i) => s + i.minutes, 0))}. ` : ""}Back from school? Add today&apos;s diary and we&apos;ll plan the rest.
          </p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Link href="/diary" className="gp-btn gp-primary" style={{ minHeight: 54, padding: "0 26px", fontSize: 16 }}>
              Add today&apos;s diary
            </Link>
            <Link href="/focus" className="gp-btn" style={{ minHeight: 54 }}>
              Start a focus session
            </Link>
          </div>
        </div>
        <div style={{ gridColumn: "span 4", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          <div className="gp-tile gp-solid" style={{ background: "var(--pink)", gridColumn: "1 / -1", display: "flex", flexDirection: "column", gap: 8 }}>
            {exams.loading ? (
              <Skeleton h={110} />
            ) : next ? (
              <>
                <span className="gp-big" style={{ fontSize: 72 }}>
                  {next.daysLeft}
                  <span style={{ fontSize: 24 }}> {next.daysLeft === 1 ? "day" : "days"}</span>
                </span>
                <b>until {next.title}</b>
              </>
            ) : (
              <>
                <b style={{ fontSize: 20 }}>No exams coming up</b>
                <span className="gp-dim">Exams from your diary show up here.</span>
              </>
            )}
          </div>
          <div className="gp-tile gp-solid" style={{ background: "var(--lav)" }}>
            <span className="gp-big" style={{ fontSize: 56 }}>{game.data?.player.streak ?? "–"}</span>
            <div style={{ fontWeight: 600, marginTop: 6 }}>day streak</div>
          </div>
          <div className="gp-tile gp-solid" style={{ background: "var(--mint)" }}>
            <span className="gp-big" style={{ fontSize: 40 }}>{game.data ? fmtMin(game.data.weekly.minutesThisWeek) : "–"}</span>
            <div style={{ fontWeight: 600, marginTop: 6 }}>studied this week</div>
          </div>
        </div>
      </section>

      <section className="gp-grid">
        <div className="gp-tile gp-stack" style={{ gridColumn: "span 7" }}>
          <h2 className="gp-title">Tonight&apos;s plan</h2>
          <ErrorNote>{tonight.error || err}</ErrorNote>
          {tonight.loading ? (
            <Rows n={4} />
          ) : items.length === 0 ? (
            <p className="gp-dim" style={{ padding: "18px 0" }}>
              Nothing planned yet. <Link href="/diary">Add today&apos;s diary</Link> to fill this in.
            </p>
          ) : (
            items.map((i) => {
              const isDone = !!i.taskId && done.has(i.taskId);
              return (
                <label key={(i.taskId ?? i.examId) + i.start} className="gp-row" style={{ opacity: isDone ? 0.5 : 1, transition: "opacity .3s" }}>
                  {i.taskId ? (
                    <input type="checkbox" className="gp-check" checked={isDone} disabled={isDone} onChange={() => tick(i.taskId!)} aria-label={`Done: ${i.title}`} />
                  ) : (
                    <Link href="/learn" className="gp-tag" style={{ background: "var(--pink)", color: "var(--ink)" }}>
                      Quiz
                    </Link>
                  )}
                  <span style={{ flex: 1, display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
                    <b style={{ textDecoration: isDone ? "line-through" : undefined }}>{i.title}</b>
                    <span className="gp-dim" style={{ fontSize: 13 }}>{i.reason}</span>
                  </span>
                  <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4, flex: "none" }}>
                    <span style={{ fontSize: 13, fontWeight: 600 }}>{i.start}–{i.end}</span>
                    {i.subject && (
                      <span className="gp-tag">
                        <Dot color={i.subject.color} />
                        {i.subject.name}
                      </span>
                    )}
                  </span>
                </label>
              );
            })
          )}
        </div>

        <div className="gp-stack" style={{ gridColumn: "span 5", gap: 16 }}>
          <div className="gp-tile gp-stack" style={{ gap: 14 }}>
            <h2 className="gp-title">Study time by subject</h2>
            {game.loading ? (
              <Rows n={3} h={30} />
            ) : study.length === 0 ? (
              <p className="gp-dim">Scan your timetable in setup to see subjects here.</p>
            ) : (
              study.map((s) => (
                <div key={s.subject.id} className="gp-stack" style={{ gap: 6 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <Dot color={s.subject.color} />
                      {s.subject.name}
                    </span>
                    <span className="gp-dim">
                      {fmtMin(s.minutesWeek)} of {fmtMin(s.weeklyTarget)}
                    </span>
                  </div>
                  <Bar percent={(100 * s.minutesWeek) / maxWeek} color={s.minutesWeek >= s.weeklyTarget ? "var(--mint)" : "var(--lav)"} />
                </div>
              ))
            )}
          </div>
          {game.data?.nextUp[0] && (
            <div className="gp-tile gp-solid" style={{ background: "var(--orange)", display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
              <div style={{ flex: "1 1 200px" }}>
                <b style={{ fontSize: 18 }}>Study {game.data.nextUp[0].subject.name} next</b>
                <p className="gp-dim" style={{ fontSize: 14, marginTop: 4 }}>
                  {game.data.nextUp[0].reasons.join(" · ") || "It's had the least time lately."}
                </p>
              </div>
              <Link href="/focus" className="gp-btn" style={{ background: "var(--ink)", color: "#fff", borderColor: "var(--ink)" }}>
                {game.data.nextUp[0].suggestedMinutes} min
              </Link>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
