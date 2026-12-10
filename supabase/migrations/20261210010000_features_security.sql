-- GrindPal: guide features (notes, flashcards, grade tracker, settings, teacher tasks)
-- plus AI quotas, AI cache and rate limiting.

-- ───────────────────────── Settings / accessibility (Level 3) ─────────────────────────
alter table public.profiles
  add column large_text    boolean not null default false,
  add column high_contrast boolean not null default false,
  add column reduce_motion boolean not null default false,
  add column theme         text not null default 'system' check (theme in ('light', 'dark', 'system'));

-- ───────────────────────── My Learning: notes + flashcards (Level 1) ─────────────────────────
create table public.notes (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  subject_id   uuid references public.subjects (id) on delete set null,
  title        text not null check (char_length(title) between 1 and 120),
  content      text not null default '' check (char_length(content) <= 20000),
  summary      jsonb,          -- AI key points, checked by the student
  summary_hash text,           -- hash of content the summary was made from (no re-summarising unchanged notes)
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create trigger notes_updated before update on public.notes
  for each row execute function public.set_updated_at();

create table public.flashcards (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  subject_id  uuid references public.subjects (id) on delete set null,
  note_id     uuid references public.notes (id) on delete set null,
  front       text not null check (char_length(front) between 1 and 300),
  back        text not null check (char_length(back) between 1 and 600),
  box         smallint not null default 1 check (box between 1 and 5),   -- Leitner box: 1 = review often
  due_on      date not null default current_date,
  source      text not null default 'manual' check (source in ('manual', 'ai')),
  created_at  timestamptz not null default now()
);
create index flashcards_due on public.flashcards (user_id, due_on);

-- ───────────────────────── Grade Tracker (Level 2) ─────────────────────────
alter table public.subjects add column target_percent smallint check (target_percent between 1 and 100);

create table public.assessments (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  subject_id  uuid not null references public.subjects (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 120),
  score       numeric not null check (score >= 0),
  max_score   numeric not null check (max_score > 0),
  weight      numeric not null default 1 check (weight > 0),
  taken_on    date not null default current_date,
  created_at  timestamptz not null default now(),
  check (score <= max_score)
);
create index assessments_subject on public.assessments (user_id, subject_id, taken_on);

-- ───────────────────────── Focus mode: server-timed sessions ─────────────────────────
-- A session is opened by the server (started_at = now()) and closed by the server, so time can't be faked.
alter table public.focus_sessions alter column ended_at drop not null;
alter table public.focus_sessions alter column started_at set default now();
alter table public.focus_sessions drop constraint if exists focus_sessions_check;
alter table public.focus_sessions add constraint focus_sessions_valid
  check (ended_at is null or (ended_at > started_at and ended_at - started_at <= interval '4 hours'));
-- Times come from the database clock only: start/stop through these functions, no direct writes.
revoke insert, update on public.focus_sessions from anon, authenticated;

create or replace function public.start_focus(p_task uuid default null, p_subject uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  -- close any session left open (tab closed etc.), capped at 4 hours
  update public.focus_sessions set ended_at = least(now(), started_at + interval '4 hours')
   where user_id = auth.uid() and ended_at is null;
  -- only link a task/subject the caller owns
  if p_task is not null and not exists (select 1 from public.tasks where id = p_task and user_id = auth.uid()) then p_task := null; end if;
  if p_subject is not null and not exists (select 1 from public.subjects where id = p_subject and user_id = auth.uid()) then p_subject := null; end if;
  insert into public.focus_sessions (user_id, task_id, subject_id, started_at)
  values (auth.uid(), p_task, p_subject, now()) returning id into v_id;
  return v_id;
end $$;

create or replace function public.stop_focus(p_id uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_minutes integer;
begin
  update public.focus_sessions
     set ended_at = greatest(started_at + interval '1 second', least(now(), started_at + interval '4 hours'))
   where id = p_id and user_id = auth.uid() and ended_at is null
  returning minutes into v_minutes;
  if v_minutes is null then raise exception 'Session not found or already stopped'; end if;
  return v_minutes;
end $$;
revoke execute on function public.start_focus(uuid, uuid) from anon;
revoke execute on function public.stop_focus(uuid) from anon;

-- ───────────────────────── Teacher / parent assigned tasks (Level 3) ─────────────────────────
alter table public.tasks add column assigned_by uuid references public.profiles (id) on delete set null;

create or replace function public.assign_task(
  p_student uuid, p_title text, p_due date, p_type public.task_type default 'homework', p_notes text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role in ('teacher', 'parent')) then
    raise exception 'Only teachers or parents can assign tasks';
  end if;
  if not exists (select 1 from public.guardian_links where guardian_id = auth.uid() and student_id = p_student) then
    raise exception 'Not linked to this student';
  end if;
  insert into public.tasks (user_id, title, due_date, planned_for, type, notes, source, assigned_by)
  values (p_student, left(p_title, 200), p_due, greatest(current_date, p_due - 1), p_type, left(p_notes, 2000), 'teacher', auth.uid())
  returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.assign_task(uuid, text, date, public.task_type, text) from anon;

-- Only parents/teachers can redeem a student's code.
create or replace function public.redeem_invite(p_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_student uuid;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role in ('teacher', 'parent')) then
    raise exception 'Only parent or teacher accounts can link to a student';
  end if;
  select student_id into v_student from public.invite_codes
   where code = upper(p_code) and expires_at > now();
  if v_student is null then raise exception 'Invalid or expired code'; end if;
  insert into public.guardian_links (guardian_id, student_id)
  values (auth.uid(), v_student) on conflict do nothing;
  delete from public.invite_codes where code = upper(p_code);
  return v_student;
end $$;
revoke execute on function public.redeem_invite(text) from anon;

-- ───────────────────────── AI quota (keeps OpenRouter calls low) ─────────────────────────
create table public.ai_usage (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day     date not null default current_date,
  count   integer not null default 0,
  last_at timestamptz,
  primary key (user_id, day)
);

-- Atomically take one AI call from today's allowance. Returns 'ok', 'daily_limit' or 'too_fast'.
create or replace function public.consume_ai_call(p_daily_limit integer, p_min_gap_seconds integer)
returns text language plpgsql security definer set search_path = '' as $$
declare v_row public.ai_usage;
begin
  if auth.uid() is null then return 'unauthenticated'; end if;
  insert into public.ai_usage (user_id, day, count) values (auth.uid(), current_date, 0)
  on conflict (user_id, day) do nothing;
  select * into v_row from public.ai_usage where user_id = auth.uid() and day = current_date for update;
  if v_row.count >= p_daily_limit then return 'daily_limit'; end if;
  if v_row.last_at is not null and v_row.last_at > now() - make_interval(secs => p_min_gap_seconds) then
    return 'too_fast';
  end if;
  update public.ai_usage set count = count + 1, last_at = now()
   where user_id = auth.uid() and day = current_date;
  return 'ok';
end $$;
revoke execute on function public.consume_ai_call(integer, integer) from anon;

-- Remaining calls today (for the UI)
create or replace function public.ai_calls_today()
returns integer language sql stable security definer set search_path = '' as $$
  select coalesce((select count from public.ai_usage where user_id = auth.uid() and day = current_date), 0);
$$;

-- ───────────────────────── AI cache (same input → no new call) ─────────────────────────
create table public.ai_cache (
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  key        text not null,          -- sha256 of feature + inputs
  result     jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, key)
);

-- ───────────────────────── Rate limiting (login, signup, etc.) ─────────────────────────
create table public.rate_limits (
  key          text primary key,     -- e.g. 'login:<hashed ip>'
  window_start timestamptz not null default now(),
  count        integer not null default 0
);

-- true = allowed. Fixed window. Callable before login (anon) because it guards the login form itself.
create or replace function public.hit_rate_limit(p_key text, p_max integer, p_window_seconds integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  insert into public.rate_limits as r (key, window_start, count) values (left(p_key, 200), now(), 1)
  on conflict (key) do update set
    count = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.count + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning count into v_count;
  -- tidy old rows now and then
  if random() < 0.01 then
    delete from public.rate_limits where window_start < now() - interval '1 day';
  end if;
  return v_count <= p_max;
end $$;
grant execute on function public.hit_rate_limit(text, integer, integer) to anon, authenticated;

-- ───────────────────────── RLS for new tables ─────────────────────────
alter table public.notes       enable row level security;
alter table public.flashcards  enable row level security;
alter table public.assessments enable row level security;
alter table public.ai_usage    enable row level security;
alter table public.ai_cache    enable row level security;
alter table public.rate_limits enable row level security;   -- no policies: only the function touches it

do $$
declare t text;
begin
  foreach t in array array['notes', 'flashcards', 'assessments'] loop
    execute format('create policy "owner or guardian reads" on public.%I for select using (public.can_read(user_id))', t);
    execute format('create policy "owner inserts" on public.%I for insert with check (user_id = auth.uid())', t);
    execute format('create policy "owner updates" on public.%I for update using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('create policy "owner deletes" on public.%I for delete using (user_id = auth.uid())', t);
  end loop;
end $$;

create policy "own usage" on public.ai_usage for select using (user_id = auth.uid());
create policy "own cache read" on public.ai_cache for select using (user_id = auth.uid());
create policy "own cache write" on public.ai_cache for insert with check (user_id = auth.uid());
create policy "own cache update" on public.ai_cache for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own cache delete" on public.ai_cache for delete using (user_id = auth.uid());

-- Nobody should hit the database's own HTTP API without going through the app.
-- (The app server uses the publishable key + the user's session; RLS still applies to every query.)
revoke all on public.rate_limits from anon, authenticated;
revoke insert, update, delete on public.ai_usage from anon, authenticated;
