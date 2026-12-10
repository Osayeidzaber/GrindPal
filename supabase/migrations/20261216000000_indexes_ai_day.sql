-- finding.md DB5: indexes on hot paths that were seq-scanning.
create index if not exists friendships_addressee on public.friendships (addressee_id);
create index if not exists purchases_user on public.purchases (user_id);
create index if not exists quiz_attempts_user on public.quiz_attempts (user_id, created_at desc);
create index if not exists uploads_user on public.uploads (user_id);
create index if not exists goals_user on public.goals (user_id);
create index if not exists exams_user_date on public.exams (user_id, exam_date);
create index if not exists rate_limits_window on public.rate_limits (window_start);

-- finding.md DB3: the AI allowance resets at the student's own midnight, not UTC.
create or replace function public.consume_ai_call(p_daily_limit integer, p_min_gap_seconds integer)
returns text language plpgsql security definer set search_path = '' as $$
declare v_row public.ai_usage; v_day date;
begin
  if auth.uid() is null then return 'unauthenticated'; end if;
  v_day := public.user_today(auth.uid());
  insert into public.ai_usage (user_id, day, count) values (auth.uid(), v_day, 0)
  on conflict (user_id, day) do nothing;
  select * into v_row from public.ai_usage where user_id = auth.uid() and day = v_day for update;
  if v_row.count >= p_daily_limit then return 'daily_limit'; end if;
  if v_row.last_at is not null and v_row.last_at > now() - make_interval(secs => p_min_gap_seconds) then
    return 'too_fast';
  end if;
  update public.ai_usage set count = count + 1, last_at = now() where user_id = auth.uid() and day = v_day;
  return 'ok';
end $$;
revoke execute on function public.consume_ai_call(integer, integer) from anon;

create or replace function public.ai_calls_today()
returns integer language sql stable security definer set search_path = '' as $$
  select coalesce((select count from public.ai_usage where user_id = auth.uid() and day = public.user_today(auth.uid())), 0);
$$;
