import "server-only";
import { check } from "@/lib/api";
import { addDays, daysBetween, isoDateInTz } from "@/lib/schedule";
import type { DB } from "@/lib/supabase/server";
import { letterGrade, predictNext } from "@/lib/grade-math";

export { letterGrade, predictNext };

// Numbers for the Progress page and Grade Tracker. Every query filters by user_id explicitly.

type Assessment = { id: string; subject_id: string; name: string; score: number; max_score: number; weight: number; taken_on: string };

/** Grade Tracker: current weighted grade, trend prediction, and what's needed to hit the target. */
export async function gradeSummary(db: DB, userId: string, nextWeight = 1) {
  const [subjectsRes, assessRes] = await Promise.all([
    db.from("subjects").select("id, name, color, target_percent").eq("user_id", userId).order("position"),
    db.from("assessments").select("id, subject_id, name, score, max_score, weight, taken_on").eq("user_id", userId).order("taken_on"),
  ]);
  const subjects = check(subjectsRes, "load subjects") ?? [];
  const assessments = (check(assessRes, "load grades") ?? []) as Assessment[];

  return subjects.map((s) => {
    const mine = assessments.filter((a) => a.subject_id === s.id);
    // max_score 0 (legacy/seed rows) would make the percent Infinity or NaN and poison every average.
    const percents = mine.map((a) => (Number(a.max_score) > 0 ? (100 * Number(a.score)) / Number(a.max_score) : 0));
    const totalWeight = mine.reduce((sum, a) => sum + Number(a.weight), 0);
    const weighted = totalWeight
      ? mine.reduce((sum, a, i) => sum + percents[i] * Number(a.weight), 0) / totalWeight
      : null;
    const predicted = predictNext(percents);
    const target = s.target_percent as number | null;
    // Score needed on the next assessment (of weight `nextWeight`) to bring the average up to target.
    let neededNext: number | null = null;
    if (target && weighted !== null) {
      neededNext = (target * (totalWeight + nextWeight) - weighted * totalWeight) / nextWeight;
    }
    return {
      subject: { id: s.id, name: s.name, color: s.color },
      assessments: mine.map((a, i) => ({ ...a, percent: Math.round(percents[i] * 10) / 10 })),
      currentPercent: weighted === null ? null : Math.round(weighted * 10) / 10,
      currentGrade: weighted === null ? null : letterGrade(weighted),
      predictedPercent: predicted === null ? null : Math.round(predicted * 10) / 10,
      predictedGrade: predicted === null ? null : letterGrade(predicted),
      trend: percents.length < 2 ? "not_enough_data" : percents[percents.length - 1] >= percents[0] ? "up" : "down",
      targetPercent: target,
      neededOnNext:
        neededNext === null ? null
        : neededNext > 100 ? { percent: null, note: "Target can't be reached with one more assessment. Keep going!" }
        : { percent: Math.max(0, Math.round(neededNext)), note: null },
      method: "Current = weighted average of your marks. Prediction = straight-line trend of your marks so far.",
    };
  });
}

/** Charts + numbers for the Progress page. */
export async function progressStats(db: DB, userId: string, timeZone: string, days = 14) {
  const today = isoDateInTz(new Date(), timeZone);
  const from = addDays(today, -(days - 1));
  const weekStart = addDays(today, -6);

  const [focusRes, doneRes, openRes, quizRes, subjectsRes, histFocusRes, histDoneRes, logsRes, freezeRes] = await Promise.all([
    db.from("focus_sessions").select("started_at, minutes, subject_id").eq("user_id", userId).gte("started_at", `${from}T00:00:00Z`).not("ended_at", "is", null),
    db.from("tasks").select("completed_at, subject_id").eq("user_id", userId).eq("status", "done").gte("completed_at", `${from}T00:00:00Z`),
    db.from("tasks").select("id, due_date").eq("user_id", userId).neq("status", "done").is("parent_task_id", null),
    db.from("quiz_attempts").select("score, total, created_at, quizzes(subject_id, mode)").eq("user_id", userId).gte("created_at", `${addDays(today, -60)}T00:00:00Z`).order("created_at"),
    db.from("subjects").select("id, name, color").eq("user_id", userId),
    // Streaks can outlive the chart window, so activity days come from a 365-day lookback.
    db.from("focus_sessions").select("started_at").eq("user_id", userId).gte("started_at", `${addDays(today, -364)}T00:00:00Z`).not("ended_at", "is", null),
    db.from("tasks").select("completed_at").eq("user_id", userId).eq("status", "done").gte("completed_at", `${addDays(today, -364)}T00:00:00Z`),
    db.from("study_logs").select("studied_on").eq("user_id", userId).gte("studied_on", addDays(today, -364)),
    db.from("streak_freezes_used").select("day").eq("user_id", userId).gte("day", addDays(today, -364)),
  ]);
  const focus = check(focusRes, "load focus time") ?? [];
  const done = check(doneRes, "load tasks") ?? [];
  const open = check(openRes, "load tasks") ?? [];
  const quizzes = (check(quizRes, "load quiz scores") ?? []) as unknown as { score: number; total: number; created_at: string; quizzes: { subject_id: string | null; mode: string } | null }[];
  const subjects = check(subjectsRes, "load subjects") ?? [];

  const day = (ts: string) => isoDateInTz(new Date(ts), timeZone);
  const daily = Array.from({ length: days }, (_, i) => {
    const date = addDays(from, i);
    return {
      date,
      studyMinutes: focus.filter((f) => day(f.started_at) === date).reduce((s, f) => s + (f.minutes ?? 0), 0),
      tasksDone: done.filter((t) => t.completed_at && day(t.completed_at) === date).length,
    };
  });

  // Streak: consecutive days (ending today or yesterday) with study time, a finished task or a logged session.
  // Same 365-day lookback the game page uses, so the two never disagree on long streaks.
  const histFocus = check(histFocusRes, "load streak history") ?? [];
  const histDone = check(histDoneRes, "load streak history") ?? [];
  const logs = check(logsRes, "load streak history") ?? [];
  const freezesUsed = new Set((check(freezeRes, "load streak freezes") ?? []).map((f) => String(f.day).slice(0, 10)));
  const activeDays = new Set<string>([
    ...histFocus.map((f) => day(f.started_at)),
    ...histDone.filter((t) => t.completed_at).map((t) => day(t.completed_at!)),
    ...logs.map((l) => String(l.studied_on).slice(0, 10)),
  ]);
  let streak = 0;
  let cursor = activeDays.has(today) ? today : addDays(today, -1);
  let grace = !activeDays.has(today); // today not started yet doesn't break the streak
  for (let i = 0; i < 365; i++) {
    if (activeDays.has(cursor)) streak++;
    else if (freezesUsed.has(cursor) || grace) streak++; // one gap allowed: today's, or a used freeze
    else break;
    grace = false;
    cursor = addDays(cursor, -1);
  }

  const bySubject = subjects.map((s) => ({
    subject: s,
    studyMinutes: focus.filter((f) => f.subject_id === s.id).reduce((sum, f) => sum + (f.minutes ?? 0), 0),
    tasksDone: done.filter((t) => t.subject_id === s.id).length,
  }));

  const week = daily.filter((d) => d.date >= weekStart);
  return {
    today,
    daily,
    bySubject,
    quizScores: quizzes.map((q) => ({
      date: day(q.created_at),
      percent: Math.round((100 * q.score) / Math.max(1, q.total)),
      subjectId: q.quizzes?.subject_id ?? null,
      mode: q.quizzes?.mode ?? "normal",
    })),
    totals: {
      studyMinutesThisWeek: week.reduce((s, d) => s + d.studyMinutes, 0),
      tasksDoneThisWeek: week.reduce((s, d) => s + d.tasksDone, 0),
      openTasks: open.length,
      overdueTasks: open.filter((t) => t.due_date && daysBetween(today, t.due_date) < 0).length,
      streakDays: streak,
    },
  };
}
