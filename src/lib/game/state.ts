import "server-only";
import { check } from "@/lib/api";
import type { Profile } from "@/lib/api";
import { addDays, daysBetween, isoDateInTz } from "@/lib/schedule";
import type { DB } from "@/lib/supabase/server";
import { bossTaunt, COMPANIONS, companionSay, type CompanionKey, type Vibe } from "./companions";
import { levelFromXp } from "./levels";
import { claimSig } from "@/lib/game/claim";

// One loader that computes the whole game state from real study data.
// Everything here is plain rules (no AI), so it is instant, free and explainable.

type XpEvent = { source: string; ref: string; xp: number; coins: number; label: string | null; subject_id: string | null; created_at: string };

/**
 * `write: true` (only POST /api/game) also spends streak freezes for missed days and pays out newly earned
 * achievements. Every other caller gets a read-only snapshot, so a GET never changes data (finding S4).
 */
export async function loadGame(db: DB, profile: Profile, { write = false }: { write?: boolean } = {}) {
  const uid = profile.id;
  const tz = profile.timezone;
  const today = isoDateInTz(new Date(), tz);
  const since = `${addDays(today, -60)}T00:00:00Z`;
  const weekStart = addDays(today, -6);

  const [xpAll, subjectsR, focusR, logsR, openR, doneR, quizR, topicsR, examsR, invR, freezeR, achR, diaryR, coinsR] = await Promise.all([
    db.from("xp_events").select("source, ref, xp, coins, label, subject_id, created_at").eq("user_id", uid).order("created_at", { ascending: false }).limit(10000),
    db.from("subjects").select("id, name, color, weekly_minutes_target").eq("user_id", uid).order("position"),
    db.from("focus_sessions").select("started_at, minutes, subject_id").eq("user_id", uid).gte("started_at", since).not("ended_at", "is", null),
    db.from("study_logs").select("studied_on, minutes, subject_id").eq("user_id", uid).gte("studied_on", addDays(today, -60)),
    db.from("tasks").select("id, title, due_date, planned_for, subject_id, est_minutes").eq("user_id", uid).neq("status", "done").is("parent_task_id", null),
    db.from("tasks").select("id, completed_at, subject_id").eq("user_id", uid).eq("status", "done").is("parent_task_id", null),
    db.from("quiz_attempts").select("score, total, created_at, quizzes(subject_id, mode)").eq("user_id", uid).gte("created_at", since),
    db.from("syllabus_topics").select("id, subject_id, parent_id, status, title, position, percent_read").eq("user_id", uid),
    db.from("exams").select("id, title, exam_date, subject_id, topic_ids, created_at").eq("user_id", uid).gte("exam_date", addDays(today, -1)).order("exam_date"),
    db.from("inventory").select("item_key, qty").eq("user_id", uid),
    db.from("streak_freezes_used").select("day").eq("user_id", uid),
    db.from("achievements").select("key, unlocked_at").eq("user_id", uid),
    db.from("diary_entries").select("entry_date").eq("user_id", uid),
    db.rpc("my_coins"),
  ]);

  const xpEvents = (check(xpAll, "load XP") ?? []) as XpEvent[];
  const subjects = check(subjectsR, "load subjects") ?? [];
  const focus = check(focusR, "load focus") ?? [];
  const logs = check(logsR, "load study logs") ?? [];
  const open = check(openR, "load tasks") ?? [];
  const done = check(doneR, "load tasks") ?? [];
  const quizzes = (check(quizR, "load quizzes") ?? []) as unknown as { score: number; total: number; created_at: string; quizzes: { subject_id: string | null; mode: string } | null }[];
  const topics = check(topicsR, "load topics") ?? [];
  const exams = check(examsR, "load exams") ?? [];
  const inventory = check(invR, "load inventory") ?? [];
  const freezesUsed = new Set((check(freezeR, "load streak") ?? []).map((f) => f.day as string));
  const unlocked = new Set((check(achR, "load achievements") ?? []).map((a) => a.key as string));
  const diaryDays = new Set((check(diaryR, "load diary") ?? []).map((d) => d.entry_date as string));

  const day = (ts: string) => isoDateInTz(new Date(ts), tz);
  const hour = (ts: string) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hour12: false }).format(new Date(ts))) % 24; // en-GB can render midnight as "24"

  // ── XP, level, coins ──
  const totalXp = xpEvents.reduce((s, e) => s + e.xp, 0);
  const level = levelFromXp(totalXp);
  const xpOn = (from: string, to = today) => xpEvents.filter((e) => day(e.created_at) >= from && day(e.created_at) <= to).reduce((s, e) => s + e.xp, 0);

  // ── Study minutes per subject (timer + manual logs) ──
  const minutes = (subjectId: string | null, from: string, to = today) =>
    focus.filter((f) => (subjectId === null || f.subject_id === subjectId) && day(f.started_at) >= from && day(f.started_at) <= to).reduce((s, f) => s + (f.minutes ?? 0), 0) +
    logs.filter((l) => (subjectId === null || l.subject_id === subjectId) && l.studied_on >= from && l.studied_on <= to).reduce((s, l) => s + l.minutes, 0);

  const recentQuizPct = (subjectId: string) => {
    const mine = quizzes.filter((q) => q.quizzes?.subject_id === subjectId).slice(-5);
    return mine.length ? mine.reduce((s, q) => s + q.score / Math.max(1, q.total), 0) / mine.length : null;
  };

  const study = subjects.map((s) => {
    const mine = topics.filter((t) => t.subject_id === s.id);
    const coverage = mine.length ? mine.filter((t) => t.status === "covered").length / mine.length : 0;
    const quizAvg = recentQuizPct(s.id);
    const week = minutes(s.id, weekStart);
    const target = s.weekly_minutes_target as number;
    const effort = target ? Math.min(1, week / target) : 1;
    // Mastery: syllabus covered 40% · recent quiz accuracy 40% · this week's effort vs target 20%
    const mastery = Math.round(100 * (0.4 * coverage + 0.4 * (quizAvg ?? 0) + 0.2 * effort));
    return {
      subject: { id: s.id, name: s.name, color: s.color },
      minutesToday: minutes(s.id, today),
      minutesWeek: week,
      minutesTotal: minutes(s.id, addDays(today, -60)),
      weeklyTarget: target,
      homeworkDone: done.filter((t) => t.subject_id === s.id).length,
      homeworkOpen: open.filter((t) => t.subject_id === s.id).length,
      topicsCovered: mine.filter((t) => t.status === "covered").length,
      topicsTotal: mine.length,
      quizAverage: quizAvg === null ? null : Math.round(quizAvg * 100),
      mastery,
    };
  });
  const totalWeek = study.reduce((s, x) => s + x.minutesWeek, 0);
  const studyWithShare = study.map((x) => ({ ...x, sharePercent: totalWeek ? Math.round((100 * x.minutesWeek) / totalWeek) : 0 }));

  // ── What to study next (the guide's core problem) ──
  const overdue = open.filter((t) => t.due_date && daysBetween(today, t.due_date) < 0);
  const nextUp = studyWithShare
    .map((s) => {
      const exam = exams.find((e) => e.subject_id === s.subject.id && e.exam_date >= today);
      const examDays = exam ? daysBetween(today, exam.exam_date) : null;
      const overdueHere = overdue.filter((t) => t.subject_id === s.subject.id).length;
      const behind = s.weeklyTarget ? Math.max(0, (s.weeklyTarget - s.minutesWeek) / s.weeklyTarget) : 0;
      // Score parts, shown to the student in "Why this?" so they can see exactly how the pick was made.
      const parts = [
        { label: exam ? `Test: ${exam.title}` : "No test in the next 2 weeks", points: examDays !== null && examDays <= 14 ? (15 - examDays) * 5 : 0 },
        { label: `Mastery ${s.mastery}%`, points: Math.round((100 - s.mastery) * 0.5) },
        { label: `${overdueHere} overdue`, points: overdueHere * 15 },
        { label: `${s.minutesWeek} of ${s.weeklyTarget || 0} min this week`, points: Math.round(behind * 30) },
      ];
      const score = parts.reduce((n, p) => n + p.points, 0);
      // The concrete thing to do: the earliest-due open task, else the first topic not covered yet.
      const task = open.filter((t) => t.subject_id === s.subject.id).sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"))[0];
      // Chapters first (top level of the syllabus), least read first, then syllabus order. Half-read ones say "Finish".
      const topic = (topics as { id: string; subject_id: string; parent_id?: string | null; status: string; title?: string; position?: number; percent_read?: number }[])
        .filter((t) => t.subject_id === s.subject.id && t.status !== "covered" && !t.parent_id)
        .sort((a, b) => (b.percent_read ?? 0) - (a.percent_read ?? 0) || (a.position ?? 0) - (b.position ?? 0))[0];
      const action = task ? { kind: "task" as const, text: task.title, id: task.id as string } : topic?.title ? { kind: "topic" as const, text: `${topic.percent_read ? `Finish (${topic.percent_read}% read)` : "Start"}: ${topic.title}`, id: topic.id } : { kind: "review" as const, text: "Quick quiz to see what's stuck", id: null };
      const reasons = [
        examDays !== null && examDays <= 14 ? `${exam!.title} in ${examDays} ${(examDays) === 1 ? "day" : "days"}` : null,
        overdueHere ? `${overdueHere} overdue ${overdueHere === 1 ? "task" : "tasks"}` : null,
        behind > 0.3 ? `only ${s.minutesWeek} of ${s.weeklyTarget} min this week` : null,
        s.mastery < 50 ? `mastery ${s.mastery}%` : null,
      ].filter(Boolean) as string[];
      return { subject: s.subject, score: Math.round(score), reasons, parts, action, suggestedMinutes: examDays !== null && examDays <= 3 ? 45 : 25 };
    })
    .sort((a, b) => b.score - a.score);

  // ── Streak (any study activity on a day), with streak freezes ──
  const activeDays = new Set<string>([
    ...xpEvents.filter((e) => ["task", "focus", "quiz", "card", "study_log"].includes(e.source)).map((e) => day(e.created_at)),
    ...focus.filter((f) => (f.minutes ?? 0) > 0).map((f) => day(f.started_at)),
    ...logs.map((l) => l.studied_on as string),
  ]);
  let freezeQty = inventory.find((i) => i.item_key === "streak_freeze")?.qty ?? 0;
  const freezesToSpend: string[] = [];
  let streak = 0;
  let cursor = activeDays.has(today) ? today : addDays(today, -1);
  for (let i = 0; i < 365; i++) {
    if (activeDays.has(cursor)) streak++;
    else if (freezesUsed.has(cursor)) { /* covered earlier: keeps the streak, doesn't add */ }
    else if (freezeQty > 0 && activeDays.has(addDays(cursor, -1))) {
      freezeQty--;
      freezesToSpend.push(cursor);
    } else break;
    cursor = addDays(cursor, -1);
  }
  if (write) for (const d of freezesToSpend) await db.rpc("use_streak_freeze", { p_day: d });

  // ── Today's numbers (missions) ──
  const todayEvents = xpEvents.filter((e) => day(e.created_at) === today);
  const minutesToday = minutes(null, today);
  const tasksDoneToday = done.filter((t) => t.completed_at && day(t.completed_at) === today).length;
  const cardsToday = todayEvents.filter((e) => e.source === "card").length;
  const quizzesToday = quizzes.filter((q) => day(q.created_at) === today);
  const hardWinToday = quizzesToday.some((q) => q.quizzes?.mode === "hard" && q.score / Math.max(1, q.total) >= 0.7);
  const weakest = nextUp[0]?.subject ?? null;
  const weakMinutesToday = weakest ? minutes(weakest.id, today) : 0;

  const MISSIONS = [
    { key: "diary", title: "Upload today's diary", goal: 1, have: diaryDays.has(today) ? 1 : 0, xp: 20, coins: 5 },
    { key: "focus25", title: "Focus for 25 minutes", goal: 25, have: minutesToday, xp: 40, coins: 10 },
    { key: "quests2", title: "Clear 2 quests", goal: 2, have: tasksDoneToday, xp: 40, coins: 10 },
    { key: "cards10", title: "Review 10 flashcards", goal: 10, have: cardsToday, xp: 30, coins: 8 },
    { key: "quiz1", title: "Finish a quiz", goal: 1, have: quizzesToday.length, xp: 30, coins: 8 },
    { key: "hard70", title: "Score 70%+ in Hard Mode", goal: 1, have: hardWinToday ? 1 : 0, xp: 60, coins: 15 },
    ...(weakest ? [{ key: "weak20", title: `Study ${weakest.name} for 20 minutes`, goal: 20, have: weakMinutesToday, xp: 50, coins: 12 }] : []),
  ];
  // 3 missions a day: always the diary, plus 2 picked by date (same all day)
  const pool = MISSIONS.slice(1);
  const seed = [...(today + uid)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const chosen = [MISSIONS[0], pool[seed % pool.length], pool[(seed + 1 + (seed % (pool.length - 1))) % pool.length]].filter((m, i, a) => a.findIndex((x) => x.key === m.key) === i);
  const claimedRefs = new Set(xpEvents.filter((e) => e.source === "mission").map((e) => e.ref));
  const missions = chosen.map((m) => ({
    ...m,
    have: Math.min(m.have, m.goal),
    complete: m.have >= m.goal,
    claimed: claimedRefs.has(`${today}:${m.key}`),
    ref: `${today}:${m.key}`,
  }));

  // ── Exam bosses: XP earned in that subject since the exam was added = damage ──
  const BOSS_ADJ = ["Dread", "Shadow", "Iron", "Crimson", "Ancient", "Frost", "Storm", "Void"];
  const BOSS_NOUN = ["Golem", "Hydra", "Phantom", "Titan", "Wyrm", "Overlord", "Kraken", "Colossus"];
  const bossClaims = new Set(xpEvents.filter((e) => e.source === "boss").map((e) => e.ref));
  const bosses = exams.map((e) => {
    const h = [...e.id].reduce((a, c) => (a * 33 + c.charCodeAt(0)) >>> 0, 5);
    const subject = subjects.find((s) => s.id === e.subject_id);
    const topicCount = (e.topic_ids?.length || topics.filter((t) => t.subject_id === e.subject_id).length || 3);
    const maxHp = 150 * Math.max(3, Math.min(12, topicCount));
    const damage = xpEvents
      .filter((x) => x.subject_id && x.subject_id === e.subject_id && x.created_at >= e.created_at)
      .reduce((s, x) => s + x.xp, 0);
    const hp = Math.max(0, maxHp - damage);
    const name = `${BOSS_ADJ[h % BOSS_ADJ.length]} ${subject?.name ?? "Exam"} ${BOSS_NOUN[(h >>> 3) % BOSS_NOUN.length]}`;
    const hpPercent = Math.round((100 * hp) / maxHp);
    return {
      examId: e.id,
      name,
      exam: { title: e.title, date: e.exam_date, daysLeft: daysBetween(today, e.exam_date) },
      subject: subject ? { id: subject.id, name: subject.name, color: subject.color } : null,
      maxHp,
      hp,
      hpPercent,
      defeated: hp === 0,
      rewardClaimed: bossClaims.has(e.id),
      taunt: bossTaunt(profile.vibe as Vibe, name, hpPercent, e.id + today),
      howToHit: "Every XP you earn in this subject (quizzes, focus time, homework, flashcards) is damage.",
    };
  });

  // ── Achievements (checked here, unlocked + rewarded once) ──
  const totalFocusMin = focus.reduce((s, f) => s + (f.minutes ?? 0), 0);
  const subjectsThisWeek = study.filter((s) => s.minutesWeek > 0).length;
  const ACH = [
    { key: "first_quest", title: "First Win", desc: "Clear your first quest", ok: done.length >= 1 },
    { key: "quests_25", title: "Quest Hunter", desc: "Clear 25 quests", ok: done.length >= 25 },
    { key: "quests_100", title: "Homework Slayer", desc: "Clear 100 quests", ok: done.length >= 100 },
    { key: "focus_60", title: "In The Zone", desc: "Focus for 60 minutes in total", ok: totalFocusMin >= 60 },
    { key: "focus_600", title: "Deep Diver", desc: "Focus for 10 hours in total", ok: totalFocusMin >= 600 },
    { key: "streak_3", title: "Warming Up", desc: "3-day streak", ok: streak >= 3 },
    { key: "streak_7", title: "On Fire", desc: "7-day streak", ok: streak >= 7 },
    { key: "streak_30", title: "Unstoppable", desc: "30-day streak", ok: streak >= 30 },
    { key: "quiz_perfect", title: "Flawless", desc: "Get 100% in a quiz", ok: quizzes.some((q) => q.total > 0 && q.score === q.total) },
    { key: "hard_hero", title: "Hard Mode Hero", desc: "Score 80%+ in Hard Mode", ok: quizzes.some((q) => q.quizzes?.mode === "hard" && q.score / Math.max(1, q.total) >= 0.8) },
    { key: "boss_slayer", title: "Boss Slayer", desc: "Defeat an exam boss", ok: bosses.some((b) => b.defeated) },
    { key: "night_owl", title: "Night Owl", desc: "Start a focus session after 10 PM", ok: focus.some((f) => hour(f.started_at) >= 22) },
    { key: "early_bird", title: "Early Bird", desc: "Start a focus session before 7 AM", ok: focus.some((f) => hour(f.started_at) < 7) },
    { key: "polymath", title: "Polymath", desc: "Study 5 different subjects in one week", ok: subjectsThisWeek >= 5 },
    { key: "diary_7", title: "Dear Diary", desc: "Upload your diary on 7 days", ok: diaryDays.size >= 7 },
  ];
  const newlyUnlocked: string[] = [];
  for (const a of ACH) {
    if (write && a.ok && !unlocked.has(a.key)) {
      const { data } = await db.rpc("claim_reward", { p_source: "achievement", p_ref: a.key, p_xp: 100, p_coins: 25, p_label: `Achievement: ${a.title}`, p_sig: claimSig(uid, "achievement", a.key, 100, 25) });
      if (data) {
        unlocked.add(a.key);
        newlyUnlocked.push(a.key);
      }
    }
  }

  // ── Companion ──
  const companionKey = profile.companion as CompanionKey;
  const tonightOpen = open.filter((t) => (t.planned_for && t.planned_for <= today) || (t.due_date && daysBetween(today, t.due_date) <= 1)).length;
  const say = companionSay({
    vibe: profile.vibe as Vibe,
    nickname: profile.nickname,
    date: today,
    streak,
    overdue: overdue.length,
    openTonight: tonightOpen,
    minutesToday,
    focusSubject: weakest?.name ?? null,
  });

  const addedXp = newlyUnlocked.length * 100;
  const addedCoins = newlyUnlocked.length * 25;
  const finalLevel = addedXp ? levelFromXp(totalXp + addedXp) : level;
  const coins = Number(coinsR.data ?? 0) + addedCoins;
  return {
    today,
    player: {
      nickname: profile.nickname,
      title: profile.equipped_title,
      ...finalLevel,
      coins,
      streak,
      streakFreezes: freezeQty,
      xpToday: xpOn(today) + addedXp,
      xpThisWeek: xpOn(weekStart) + addedXp,
      xpLastWeek: xpOn(addDays(today, -13), addDays(today, -7)),
    },
    companion: {
      key: companionKey,
      ...COMPANIONS[companionKey],
      nickname: profile.companion_name ?? COMPANIONS[companionKey].name,
      skin: profile.equipped_skin,
      level: finalLevel.level,
      ...say,
    },
    study: studyWithShare,
    nextUp: nextUp.slice(0, 3),
    missions,
    todayCounts: { cardsReviewed: cardsToday, minutes: minutesToday, tasksDone: tasksDoneToday },
    bosses,
    achievements: ACH.map(({ key, title, desc }) => ({ key, title, desc, unlocked: unlocked.has(key), new: newlyUnlocked.includes(key) })),
    recentXp: xpEvents.slice(0, 15).map((e) => ({ xp: e.xp, coins: e.coins, label: e.label, source: e.source, at: e.created_at })),
    weekly: {
      minutesThisWeek: minutes(null, weekStart),
      minutesLastWeek: minutes(null, addDays(today, -13), addDays(today, -7)),
      questsThisWeek: done.filter((t) => t.completed_at && day(t.completed_at) >= weekStart).length,
    },
  };
}
