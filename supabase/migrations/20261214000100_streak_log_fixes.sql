-- Audit fixes (Dec 2026), overriding 20261210020000_game.sql:
--  1. use_streak_freeze compared p_day against the SERVER's current_date. For a UTC+6 student just
--     after midnight local time the RPC refused the freeze, so the app showed a streak kept by a
--     freeze that was never recorded. Days are now judged in the user's own timezone.
--  2. The exists-check → UPDATE → INSERT sequence was not atomic: two concurrent /api/game calls
--     (the dashboard remounts often) could both decrement inventory for one freeze. Now a single
--     INSERT ... WHERE NOT NULL (qty - 1) RETURNING does check, decrement and record at once.
--  3. reward_study_log capped manual-log XP at 120/day using the server date, while rows carry a
--     user-timezone studied_on — so the cap landed on the wrong day near midnight. Both the cap
--     window and the flashcard once-per-day ref now use the user's date.

-- ───────────────────────── Streak freeze ─────────────────────────
create or replace function public.use_streak_freeze(p_day date)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_today date; v_qty integer;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select (now() at time zone p.timezone)::date into v_today
    from public.profiles where id = auth.uid() limit 1;
  v_today := coalesce(v_today, current_date);
  if p_day >= v_today or p_day < v_today - 30 then return false; end if;
  if exists (select 1 from public.streak_freezes_used where user_id = auth.uid() and day = p_day) then return true; end if;

  insert into public.streak_freezes_used (user_id, day)
  select auth.uid(), p_day
    from (select (i.qty - 1) as left_qty from public.inventory i
           where i.user_id = auth.uid() and i.item_key = 'streak_freeze') q
   where q.left_qty >= 0
  on conflict (user_id, day) do nothing;

  if not found then return false; end if;
  update public.inventory set qty = qty - 1
   where user_id = auth.uid() and item_key = 'streak_freeze' and qty > 0;
  return true;
end $$;

-- ───────────────────────── Manual study log reward ─────────────────────────
create or replace function public.reward_study_log()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_today date; v_xp integer;
begin
  select (now() at time zone p.timezone)::date into v_today
    from public.profiles p where p.id = new.user_id limit 1;
  v_today := coalesce(v_today, current_date);
  select coalesce(sum(xp), 0) into v_xp from public.xp_events
   where user_id = new.user_id and source = 'study_log' and created_at::date = v_today;
  v_xp := greatest(0, least(new.minutes, 120 - v_xp));
  perform public.award_xp(new.user_id, 'study_log', new.id::text, v_xp, v_xp / 4, 'Studied ' || new.minutes || ' min', new.subject_id);
  return new;
end $$;
