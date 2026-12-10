-- GrindPal: initial schema
-- Every table is owned by one user (user_id = auth.uid()) and protected by Row Level Security.
-- Parents/teachers linked to a student can READ that student's data (never write).

create extension if not exists "pgcrypto";

-- ───────────────────────── Enums ─────────────────────────
create type public.user_role     as enum ('student', 'parent', 'teacher');
create type public.task_type     as enum ('homework', 'test', 'project', 'revision', 'other');
create type public.task_status   as enum ('todo', 'in_progress', 'done');
create type public.topic_status  as enum ('not_started', 'in_progress', 'covered');
create type public.goal_kind     as enum ('tasks', 'study_minutes', 'quiz_score', 'custom');
create type public.quiz_mode     as enum ('normal', 'hard');
create type public.upload_kind   as enum ('timetable', 'syllabus', 'diary');
create type public.upload_status as enum ('uploaded', 'processing', 'processed', 'failed');

-- ───────────────────────── Helpers ─────────────────────────
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ───────────────────────── Profiles ─────────────────────────
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  nickname    text not null default 'Student' check (char_length(nickname) between 1 and 40),
  grade       smallint check (grade between 1 and 13),
  role        public.user_role not null default 'student',
  timezone    text not null default 'Asia/Dhaka',
  study_start time not null default '19:00',   -- when "tonight" starts
  onboarded   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

-- Create a profile automatically when someone signs up.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, nickname, grade, role)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'nickname', ''), 'Student'),
    nullif(new.raw_user_meta_data ->> 'grade', '')::smallint,
    coalesce(nullif(new.raw_user_meta_data ->> 'role', ''), 'student')::public.user_role
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────────────────── Guardian links (parent / teacher view) ─────────────────────────
create table public.guardian_links (
  guardian_id uuid not null references public.profiles (id) on delete cascade,
  student_id  uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (guardian_id, student_id),
  check (guardian_id <> student_id)
);

-- Student shares a short code; guardian redeems it.
create table public.invite_codes (
  code        text primary key default upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 8)),
  student_id  uuid not null references public.profiles (id) on delete cascade,
  expires_at  timestamptz not null default now() + interval '7 days',
  created_at  timestamptz not null default now()
);

-- true if the current user may read `owner`'s data
create or replace function public.can_read(owner uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select owner = auth.uid()
      or exists (select 1 from public.guardian_links g
                 where g.guardian_id = auth.uid() and g.student_id = owner);
$$;

-- Guardian redeems a code
create or replace function public.redeem_invite(p_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_student uuid;
begin
  select student_id into v_student from public.invite_codes
   where code = upper(p_code) and expires_at > now();
  if v_student is null then raise exception 'Invalid or expired code'; end if;
  insert into public.guardian_links (guardian_id, student_id)
  values (auth.uid(), v_student) on conflict do nothing;
  delete from public.invite_codes where code = upper(p_code);
  return v_student;
end $$;

-- ───────────────────────── Subjects, timetable, syllabus ─────────────────────────
create table public.subjects (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 60),
  color      text not null default '#5003C0' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  icon       text,
  position   smallint not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

create table public.timetable_slots (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  subject_id  uuid not null references public.subjects (id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 0 and 6),  -- 0 = Sunday
  start_time  time not null,
  end_time    time,
  room        text,
  created_at  timestamptz not null default now()
);
create index timetable_user_day on public.timetable_slots (user_id, day_of_week, start_time);

create table public.syllabus_topics (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  title      text not null check (char_length(title) between 1 and 200),
  position   smallint not null default 0,
  status     public.topic_status not null default 'not_started',
  created_at timestamptz not null default now()
);
create index topics_subject on public.syllabus_topics (subject_id, position);

-- ───────────────────────── Uploads (photos) ─────────────────────────
create table public.uploads (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind         public.upload_kind not null,
  storage_path text not null,                 -- path inside the "uploads" bucket: <user_id>/<file>
  status       public.upload_status not null default 'uploaded',
  ai_result    jsonb,
  error        text,
  created_at   timestamptz not null default now()
);

-- ───────────────────────── Diary + tasks ─────────────────────────
create table public.diary_entries (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  entry_date date not null default current_date,
  content    text not null default '' check (char_length(content) <= 5000),
  upload_id  uuid references public.uploads (id) on delete set null,
  ai_result  jsonb,
  created_at timestamptz not null default now()
);
create index diary_user_date on public.diary_entries (user_id, entry_date desc);

create table public.tasks (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  subject_id     uuid references public.subjects (id) on delete set null,
  diary_entry_id uuid references public.diary_entries (id) on delete set null,
  parent_task_id uuid references public.tasks (id) on delete cascade,
  title          text not null check (char_length(title) between 1 and 200),
  notes          text,
  type           public.task_type not null default 'homework',
  status         public.task_status not null default 'todo',
  due_date       date,
  planned_for    date,               -- the night the student plans to do it
  est_minutes    smallint check (est_minutes between 1 and 600),
  priority       smallint not null default 2 check (priority between 1 and 3),  -- 1 = high
  source         text not null default 'manual' check (source in ('manual', 'ai', 'teacher')),
  position       integer not null default 0,
  completed_at   timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index tasks_user_due on public.tasks (user_id, status, due_date);
create trigger tasks_updated before update on public.tasks
  for each row execute function public.set_updated_at();

-- keep completed_at in step with status
create or replace function public.tasks_completed_at()
returns trigger language plpgsql as $$
begin
  if new.status = 'done' and (old is null or old.status <> 'done') then
    new.completed_at = now();
  elsif new.status <> 'done' then
    new.completed_at = null;
  end if;
  return new;
end $$;
create trigger tasks_completed before insert or update of status on public.tasks
  for each row execute function public.tasks_completed_at();

create table public.exams (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  subject_id uuid references public.subjects (id) on delete set null,
  title      text not null,
  exam_date  date not null,
  topic_ids  uuid[] not null default '{}',
  created_at timestamptz not null default now()
);

-- ───────────────────────── Goals ─────────────────────────
create table public.goals (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 120),
  kind         public.goal_kind not null default 'tasks',
  target       numeric not null default 1 check (target > 0),
  manual_value numeric not null default 0,       -- used when kind = 'custom'
  subject_id   uuid references public.subjects (id) on delete set null,
  period_start date not null default date_trunc('week', current_date)::date,
  period_end   date not null default (date_trunc('week', current_date) + interval '6 days')::date,
  archived     boolean not null default false,
  created_at   timestamptz not null default now(),
  check (period_end >= period_start)
);

-- ───────────────────────── Quizzes ─────────────────────────
create table public.quizzes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  subject_id uuid references public.subjects (id) on delete set null,
  topics     text[] not null default '{}',
  mode       public.quiz_mode not null default 'normal',
  seconds_per_question smallint not null default 60,
  questions  jsonb not null,          -- includes correct answers; only served without them
  model      text,
  created_at timestamptz not null default now()
);

create table public.quiz_attempts (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  quiz_id      uuid not null references public.quizzes (id) on delete cascade,
  answers      jsonb not null,
  score        smallint not null,
  total        smallint not null,
  time_taken_s integer,
  created_at   timestamptz not null default now()
);

-- ───────────────────────── Focus sessions ─────────────────────────
create table public.focus_sessions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  task_id    uuid references public.tasks (id) on delete set null,
  subject_id uuid references public.subjects (id) on delete set null,
  started_at timestamptz not null,
  ended_at   timestamptz not null,
  minutes    integer generated always as
               (greatest(0, floor(extract(epoch from (ended_at - started_at)) / 60))::integer) stored,
  created_at timestamptz not null default now(),
  check (ended_at > started_at and ended_at - started_at <= interval '4 hours')
);
create index focus_user_time on public.focus_sessions (user_id, started_at desc);

-- ───────────────────────── Row Level Security ─────────────────────────
alter table public.profiles        enable row level security;
alter table public.guardian_links  enable row level security;
alter table public.invite_codes    enable row level security;
alter table public.subjects        enable row level security;
alter table public.timetable_slots enable row level security;
alter table public.syllabus_topics enable row level security;
alter table public.uploads         enable row level security;
alter table public.diary_entries   enable row level security;
alter table public.tasks           enable row level security;
alter table public.exams           enable row level security;
alter table public.goals           enable row level security;
alter table public.quizzes         enable row level security;
alter table public.quiz_attempts   enable row level security;
alter table public.focus_sessions  enable row level security;

-- profiles
create policy "read own or linked profile" on public.profiles for select using (public.can_read(id)
  or exists (select 1 from public.guardian_links g where g.student_id = auth.uid() and g.guardian_id = profiles.id));
create policy "update own profile" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

-- guardian links: both sides can see; student can remove a guardian
create policy "see own links" on public.guardian_links for select
  using (guardian_id = auth.uid() or student_id = auth.uid());
create policy "student removes link" on public.guardian_links for delete using (student_id = auth.uid());

-- invite codes: student manages own
create policy "student manages codes" on public.invite_codes for all
  using (student_id = auth.uid()) with check (student_id = auth.uid());

-- Owner full access + guardian read access, for every user-owned table
do $$
declare t text;
begin
  foreach t in array array['subjects','timetable_slots','syllabus_topics','uploads','diary_entries',
                           'tasks','exams','goals','quizzes','quiz_attempts','focus_sessions']
  loop
    execute format('create policy "owner or guardian reads" on public.%I for select using (public.can_read(user_id))', t);
    execute format('create policy "owner inserts" on public.%I for insert with check (user_id = auth.uid())', t);
    execute format('create policy "owner updates" on public.%I for update using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('create policy "owner deletes" on public.%I for delete using (user_id = auth.uid())', t);
  end loop;
end $$;

-- Quiz answers must not leak to the browser: nobody can SELECT the questions column directly.
-- Questions are read only through the two functions below (one strips the answers).
revoke select on public.quizzes from anon, authenticated;
grant select (id, user_id, subject_id, topics, mode, seconds_per_question, model, created_at)
  on public.quizzes to authenticated;

-- Questions WITHOUT answers/explanations, for taking the quiz
create or replace function public.quiz_questions_public(p_quiz uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(q - 'answer_index' - 'explanation' order by ord), '[]'::jsonb)
  from public.quizzes z, jsonb_array_elements(z.questions) with ordinality as e(q, ord)
  where z.id = p_quiz and z.user_id = auth.uid();
$$;

-- Grade a submission, save the attempt, and only THEN reveal answers + explanations.
-- p_answers: JSON array of chosen option indexes (null = unanswered), same order as the questions.
create or replace function public.submit_quiz(p_quiz uuid, p_answers jsonb, p_time_taken_s integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_questions jsonb;
  v_score int := 0;
  v_total int;
  v_attempt uuid;
begin
  select z.questions into v_questions from public.quizzes z
   where z.id = p_quiz and z.user_id = auth.uid();
  if v_questions is null then raise exception 'Quiz not found'; end if;
  if jsonb_typeof(p_answers) <> 'array' then raise exception 'answers must be an array'; end if;

  v_total := jsonb_array_length(v_questions);
  select count(*) into v_score
    from jsonb_array_elements(v_questions) with ordinality as q(item, ord)
   where (p_answers -> (ord::int - 1)) = (item -> 'answer_index');

  insert into public.quiz_attempts (user_id, quiz_id, answers, score, total, time_taken_s)
  values (auth.uid(), p_quiz, p_answers, v_score, v_total, p_time_taken_s)
  returning id into v_attempt;

  return jsonb_build_object('attempt_id', v_attempt, 'score', v_score, 'total', v_total,
                            'questions', v_questions);
end $$;

revoke execute on function public.submit_quiz(uuid, jsonb, integer) from anon;
-- Scores can only be written by submit_quiz, so parents/teachers see real results.
revoke insert, update on public.quiz_attempts from anon, authenticated;
revoke execute on function public.quiz_questions_public(uuid) from anon;

-- ───────────────────────── Goal progress view ─────────────────────────
create or replace view public.goal_progress with (security_invoker = true) as
select g.*,
  case g.kind
    when 'tasks' then (select count(*) from public.tasks t
                        where t.user_id = g.user_id and t.status = 'done'
                          and t.parent_task_id is null
                          and (g.subject_id is null or t.subject_id = g.subject_id)
                          and t.completed_at::date between g.period_start and g.period_end)
    when 'study_minutes' then (select coalesce(sum(f.minutes), 0) from public.focus_sessions f
                        where f.user_id = g.user_id
                          and (g.subject_id is null or f.subject_id = g.subject_id)
                          and f.started_at::date between g.period_start and g.period_end)
    when 'quiz_score' then (select coalesce(max(round(100.0 * a.score / nullif(a.total, 0))), 0)
                        from public.quiz_attempts a join public.quizzes q on q.id = a.quiz_id
                        where a.user_id = g.user_id
                          and (g.subject_id is null or q.subject_id = g.subject_id)
                          and a.created_at::date between g.period_start and g.period_end)
    else g.manual_value
  end::numeric as current_value
from public.goals g;

-- ───────────────────────── Storage: private "uploads" bucket ─────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('uploads', 'uploads', false, 8388608, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "users read own files" on storage.objects for select
  using (bucket_id = 'uploads' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users upload own files" on storage.objects for insert
  with check (bucket_id = 'uploads' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users delete own files" on storage.objects for delete
  using (bucket_id = 'uploads' and (storage.foldername(name))[1] = auth.uid()::text);
