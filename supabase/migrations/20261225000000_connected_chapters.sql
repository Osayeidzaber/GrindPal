-- Connected study loop: syllabus -> chapters/topics (with progress) -> focus minutes -> exams -> tonight's plan.
-- Reuses public.syllabus_topics as the chapter list (no new topic table). Status mapping for the UI:
--   not_started = "Not started", in_progress = "Reading", covered = "Done".

-- 1. Chapters: optional sub-topics (parent_id), how much is read, and where the list came from.
alter table public.syllabus_topics
  add column if not exists parent_id    uuid references public.syllabus_topics (id) on delete cascade,
  add column if not exists percent_read smallint not null default 0 check (percent_read between 0 and 100),
  add column if not exists source       text not null default 'manual' check (source in ('manual', 'scan', 'setup')),
  add column if not exists updated_at   timestamptz not null default now();
create index if not exists topics_parent on public.syllabus_topics (parent_id);
create index if not exists topics_user_subject on public.syllabus_topics (user_id, subject_id, position);

-- Keep status and percent_read consistent (done = 100 %, any reading > 0 = in progress).
create or replace function public.topic_progress_sync()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'covered' and (tg_op = 'INSERT' or old.status is distinct from 'covered') then new.percent_read := 100; end if;
  if new.percent_read = 100 then new.status := 'covered';
  elsif new.percent_read > 0 and new.status = 'not_started' then new.status := 'in_progress';
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists topics_progress_sync on public.syllabus_topics;
create trigger topics_progress_sync before insert or update on public.syllabus_topics
  for each row execute function public.topic_progress_sync();

-- 2. Focus sessions and manual study logs can point at a chapter. Minutes are never stored on the chapter
--    (the student could edit that); they are summed from server-timed sessions in the view below.
alter table public.focus_sessions add column if not exists topic_id uuid references public.syllabus_topics (id) on delete set null;
create index if not exists focus_topic on public.focus_sessions (topic_id) where topic_id is not null;
alter table public.study_logs add column if not exists topic_id uuid references public.syllabus_topics (id) on delete set null;
create index if not exists study_logs_topic on public.study_logs (topic_id) where topic_id is not null;

-- start_focus gains p_topic. The old 2-argument version is dropped so named calls stay unambiguous;
-- existing callers that pass only p_task / p_subject keep working through the defaults.
drop function if exists public.start_focus(uuid, uuid);
create or replace function public.start_focus(p_task uuid default null, p_subject uuid default null, p_topic uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_topic_subject uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  update public.focus_sessions set ended_at = least(now(), started_at + interval '4 hours')
   where user_id = auth.uid() and ended_at is null;
  if p_task is not null and not exists (select 1 from public.tasks where id = p_task and user_id = auth.uid()) then p_task := null; end if;
  if p_subject is not null and not exists (select 1 from public.subjects where id = p_subject and user_id = auth.uid()) then p_subject := null; end if;
  if p_topic is not null then
    select subject_id into v_topic_subject from public.syllabus_topics where id = p_topic and user_id = auth.uid();
    if v_topic_subject is null then p_topic := null;
    else p_subject := coalesce(p_subject, v_topic_subject);
    end if;
  end if;
  insert into public.focus_sessions (user_id, task_id, subject_id, topic_id, started_at)
  values (auth.uid(), p_task, p_subject, p_topic, now()) returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.start_focus(uuid, uuid, uuid) from anon;
grant execute on function public.start_focus(uuid, uuid, uuid) to authenticated;

-- Per-chapter minutes + last studied (focus sessions + manual logs). security_invoker → RLS of the caller applies.
create or replace view public.topic_minutes with (security_invoker = true) as
select t.id as topic_id, t.user_id, t.subject_id,
       coalesce(f.minutes, 0) + coalesce(l.minutes, 0) as minutes_studied,
       greatest(f.last_at, l.last_at) as last_studied_at
  from public.syllabus_topics t
  left join (select topic_id, sum(minutes)::integer as minutes, max(ended_at) as last_at
               from public.focus_sessions where topic_id is not null and ended_at is not null group by topic_id) f on f.topic_id = t.id
  left join (select topic_id, sum(minutes)::integer as minutes, max(created_at) as last_at
               from public.study_logs where topic_id is not null group by topic_id) l on l.topic_id = t.id;
grant select on public.topic_minutes to authenticated;

-- 3. Exams already have topic_ids uuid[] (the chapters an exam covers); index it for "which exams cover this chapter".
create index if not exists exams_topic_ids on public.exams using gin (topic_ids);

-- 4. Setup checklist: short first run, the rest done later in small steps.
--    Most steps are detected from real data by the API; this row only stores what can't be detected
--    (steps the student ticked or skipped, and whether the checklist was hidden).
create table if not exists public.setup_progress (
  user_id      uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  done         text[] not null default '{}',
  skipped      text[] not null default '{}',
  dismissed_at timestamptz,
  updated_at   timestamptz not null default now(),
  check (cardinality(done) <= 30 and cardinality(skipped) <= 30)
);
alter table public.setup_progress enable row level security;
create policy "owner reads" on public.setup_progress for select using (public.can_read(user_id));
create policy "owner inserts" on public.setup_progress for insert with check (user_id = auth.uid());
create policy "owner updates" on public.setup_progress for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "owner deletes" on public.setup_progress for delete using (user_id = auth.uid());
grant select, insert, update, delete on public.setup_progress to authenticated;
