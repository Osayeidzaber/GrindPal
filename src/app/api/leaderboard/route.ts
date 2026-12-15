import type { NextRequest } from "next/server";
import { check, requireStudent, route } from "@/lib/api";
import { levelFromXp } from "@/lib/game/levels";

/**
 * Friends leaderboard (?days=7 or 30). Shows only totals: points, homework done, study minutes,
 * plus homework done per subject. Nobody can see anyone else's tasks, notes or grades.
 */
export const GET = route(async (request: NextRequest) => {
  const { db } = await requireStudent();
  const d = Number(request.nextUrl.searchParams.get("days") ?? 7);
  const days = d === 30 ? 30 : d === 1 ? 1 : 7;

  const [board, bySubject] = await Promise.all([db.rpc("friend_leaderboard", { p_days: days }), db.rpc("friend_subject_board", { p_days: days })]);
  const rows = (check(board, "load the leaderboard") ?? []) as {
    user_id: string; nickname: string; companion: string; equipped_title: string | null; is_me: boolean;
    total_xp: number; period_xp: number; homework_done: number; study_minutes: number;
  }[];
  const subjectRows = (check(bySubject, "load the leaderboard") ?? []) as { subject: string; user_id: string; nickname: string; is_me: boolean; homework_done: number }[];

  const subjects: Record<string, { nickname: string; isMe: boolean; homeworkDone: number }[]> = {};
  for (const r of subjectRows) (subjects[r.subject] ??= []).push({ nickname: r.nickname, isMe: r.is_me, homeworkDone: Number(r.homework_done) });

  // Ties (e.g. everyone on 0 points) go to whoever studied more, then did more homework, not database order.
  rows.sort((a, b) => Number(b.period_xp) - Number(a.period_xp) || Number(b.study_minutes) - Number(a.study_minutes) || Number(b.homework_done) - Number(a.homework_done));
  return Response.json({
    days,
    board: rows.map((r, i) => ({
      rank: i + 1,
      userId: r.is_me ? "me" : r.user_id,
      nickname: r.nickname,
      companion: r.companion,
      title: r.equipped_title,
      isMe: r.is_me,
      level: levelFromXp(Number(r.total_xp)).level,
      points: Number(r.period_xp),
      homeworkDone: Number(r.homework_done),
      studyMinutes: Number(r.study_minutes),
    })),
    subjects,
  });
});
