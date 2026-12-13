-- Leaderboard points come from studying (homework, focus, quizzes, cards, logs), not from claiming rewards,
-- so "points" match the homework and minutes next to them. 0-minute sessions don't count as time.
create or replace function public.friend_leaderboard(p_days integer default 7)
returns table (user_id uuid, nickname text, companion text, equipped_title text, is_me boolean,
               total_xp bigint, period_xp bigint, homework_done bigint, study_minutes bigint)
language sql stable security definer set search_path = '' as $$
  with people as (
    select auth.uid() as id
    union
    select case when requester_id = auth.uid() then addressee_id else requester_id end
      from public.friendships
     where status = 'accepted' and (requester_id = auth.uid() or addressee_id = auth.uid())
  ), since as (select now() - make_interval(days => least(greatest(p_days, 1), 365)) as t)
  select pr.id, pr.nickname, pr.companion, pr.equipped_title, pr.id = auth.uid(),
    coalesce((select sum(x.xp) from public.xp_events x where x.user_id = pr.id), 0),
    coalesce((select sum(x.xp) from public.xp_events x, since where x.user_id = pr.id and x.created_at >= since.t and x.source in ('task', 'focus', 'quiz', 'card', 'study_log')), 0),
    (select count(*) from public.tasks t, since where t.user_id = pr.id and t.status = 'done'
        and t.parent_task_id is null and t.completed_at >= since.t),
    coalesce((select sum(f.minutes) from public.focus_sessions f, since where f.user_id = pr.id and f.started_at >= since.t), 0)
      + coalesce((select sum(l.minutes) from public.study_logs l, since where l.user_id = pr.id and l.created_at >= since.t), 0)
  from people pe join public.profiles pr on pr.id = pe.id
  order by 7 desc, 6 desc;
$$;
