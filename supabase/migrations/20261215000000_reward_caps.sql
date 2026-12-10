-- Audit fixes (finding.md S1, S2) plus a runtime bug in 20261214000100.
--  1. use_streak_freeze referenced alias "p" without declaring it, so every call raised
--     "missing FROM-clause entry" at runtime. Redefined with the alias.
--  2. reward_task paid for tasks INSERTED as done (50 per request) with no daily cap: ~6,000 XP
--     per call. Now only a todo→done change pays, and task XP is capped at 400 per user-day.
--  3. reward_card had no aggregate cap: now 60 XP per user-day (30 reviews).
--  4. reward_study_log compared a UTC created_at date with the user's date; both now user-time.
--  5. Students could DELETE quiz attempts, quizzes and focus sessions (restore_grants re-granted it),
--     hiding history from progress and the guardian view. The app never deletes these rows.

-- The user's "today" in their own time zone.
create or replace function public.user_today(p_user uuid)
returns date language sql stable security definer set search_path = '' as $$
  select coalesce((select (now() at time zone p.timezone)::date from public.profiles p where p.id = p_user), current_date);
$$;
revoke execute on function public.user_today(uuid) from public, anon, authenticated;

-- XP a user already earned today from one source.
create or replace function public.xp_today(p_user uuid, p_source text)
returns integer language sql stable security definer set search_path = '' as $$
  select coalesce(sum(e.xp), 0)::integer
    from public.xp_events e join public.profiles p on p.id = e.user_id
   where e.user_id = p_user and e.source = p_source
     and (e.created_at at time zone p.timezone)::date = public.user_today(p_user);
$$;
revoke execute on function public.xp_today(uuid, text) from public, anon, authenticated;

-- 1 ── Streak freeze
create or replace function public.use_streak_freeze(p_day date)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_today date;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  v_today := public.user_today(auth.uid());
  if p_day >= v_today or p_day < v_today - 30 then return false; end if;
  if exists (select 1 from public.streak_freezes_used where user_id = auth.uid() and day = p_day) then return true; end if;

  insert into public.streak_freezes_used (user_id, day)
  select auth.uid(), p_day
    from public.inventory i
   where i.user_id = auth.uid() and i.item_key = 'streak_freeze' and i.qty >= 1
  on conflict (user_id, day) do nothing;

  if not found then return false; end if;
  update public.inventory set qty = qty - 1
   where user_id = auth.uid() and item_key = 'streak_freeze' and qty > 0;
  return true;
end $$;

-- 2 ── Tasks
create or replace function public.reward_task()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_xp integer; v_left integer;
begin
  -- Only finishing a task pays; creating one already marked done earns nothing.
  if tg_op <> 'UPDATE' or new.status <> 'done' or old.status = 'done' then return new; end if;
  v_left := greatest(0, 400 - public.xp_today(new.user_id, 'task'));
  if v_left = 0 then return new; end if;
  if new.parent_task_id is null then
    v_xp := 20 + least(coalesce(new.est_minutes, 30), 120) / 2;
    if new.due_date is not null and public.user_today(new.user_id) <= new.due_date then v_xp := (v_xp * 3) / 2; end if;
    v_xp := least(v_xp, v_left);
    perform public.award_xp(new.user_id, 'task', new.id::text, v_xp, v_xp / 5, 'Quest cleared: ' || new.title, new.subject_id);
  else
    perform public.award_xp(new.user_id, 'task', new.id::text, least(5, v_left), 1, 'Step done: ' || new.title, new.subject_id);
  end if;
  return new;
end $$;

-- 3 ── Flashcards
create or replace function public.reward_card()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.due_on is distinct from old.due_on and public.xp_today(new.user_id, 'card') < 60 then
    perform public.award_xp(new.user_id, 'card', new.id::text || ':' || public.user_today(new.user_id), 2, 0, 'Flashcard review', new.subject_id);
  end if;
  return new;
end $$;

-- 4 ── Manual study log
create or replace function public.reward_study_log()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_xp integer;
begin
  v_xp := greatest(0, least(new.minutes, 120 - public.xp_today(new.user_id, 'study_log')));
  perform public.award_xp(new.user_id, 'study_log', new.id::text, v_xp, v_xp / 4, 'Studied ' || new.minutes || ' min', new.subject_id);
  return new;
end $$;

-- 5 ── History students can't erase
revoke delete on public.quiz_attempts, public.quizzes, public.focus_sessions from authenticated;
