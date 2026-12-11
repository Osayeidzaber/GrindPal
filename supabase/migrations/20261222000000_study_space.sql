-- Study space: a proper workspace per subject for O/A Level, IGCSE, SSC and HSC students.
-- Stored papers (upload or link), nested notes tied to topics/papers, attempts linked to papers, spaced note review.

alter table public.profiles add column if not exists level text
  check (level is null or level in ('igcse', 'o_level', 'as_level', 'a_level', 'ssc', 'hsc', 'ib', 'other'));
alter table public.subjects add column if not exists level text
  check (level is null or level in ('igcse', 'o_level', 'as_level', 'a_level', 'ssc', 'hsc', 'ib', 'other'));
alter table public.subjects add column if not exists syllabus_code text
  check (syllabus_code is null or char_length(syllabus_code) between 1 and 20);

-- The papers a student keeps: past papers, school test papers, mark schemes, worksheets.
create table if not exists public.study_papers (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  subject_id    uuid not null references public.subjects (id) on delete cascade,
  kind          text not null default 'past_paper' check (kind in ('past_paper', 'test_paper', 'mark_scheme', 'worksheet')),
  title         text not null check (char_length(title) between 1 and 120),
  year          smallint check (year is null or year between 1990 and 2100),
  session       text check (session is null or char_length(session) between 1 and 30),
  code          text check (code is null or char_length(code) between 1 and 20),
  max_score     numeric(6, 1) check (max_score is null or max_score > 0),
  limit_minutes smallint check (limit_minutes is null or limit_minutes between 1 and 600),
  url           text check (url is null or (char_length(url) <= 600 and url ~ '^https?://')),
  storage_path  text,                                  -- <user_id>/<uuid>.<ext> in the private "papers" bucket
  file_name     text check (file_name is null or char_length(file_name) <= 160),
  file_size     integer,
  mime          text,
  topics        text[] not null default '{}',
  created_at    timestamptz not null default now()
);
create index if not exists study_papers_user_subject on public.study_papers (user_id, subject_id, created_at desc);
alter table public.study_papers enable row level security;
create policy "owner reads" on public.study_papers for select using (public.can_read(user_id));
create policy "owner inserts" on public.study_papers for insert with check (user_id = auth.uid());
create policy "owner updates" on public.study_papers for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "owner deletes" on public.study_papers for delete using (user_id = auth.uid());
grant select, insert, update, delete on public.study_papers to authenticated;

-- Attempts (past_papers rows) can point at the stored paper; SSC/HSC sessions and boards.
alter table public.past_papers add column if not exists doc_id uuid references public.study_papers (id) on delete set null;
create index if not exists past_papers_doc on public.past_papers (doc_id);
alter table public.past_papers drop constraint if exists past_papers_board_check;
alter table public.past_papers add constraint past_papers_board_check check (board in ('cambridge', 'edexcel', 'national_bd', 'other'));
alter table public.past_papers drop constraint if exists past_papers_session_check;
alter table public.past_papers add constraint past_papers_session_check check (session in ('may_june', 'oct_nov', 'feb_mar', 'jan', 'annual', 'test', 'other'));

-- Notes: nested pages, linked to a paper, spaced review (box 0 = never reviewed; 1..5 = 1,3,7,14,30 days).
alter table public.notes add column if not exists parent_id uuid references public.notes (id) on delete set null;
alter table public.notes add column if not exists paper_id uuid references public.study_papers (id) on delete set null;
alter table public.notes add column if not exists review_box smallint not null default 0 check (review_box between 0 and 5);
alter table public.notes add column if not exists next_review date;

-- Private bucket for paper files.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('papers', 'papers', false, 15728640, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
create policy "users read own papers" on storage.objects for select
  using (bucket_id = 'papers' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users upload own papers" on storage.objects for insert
  with check (bucket_id = 'papers' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users delete own papers" on storage.objects for delete
  using (bucket_id = 'papers' and (storage.foldername(name))[1] = auth.uid()::text);
