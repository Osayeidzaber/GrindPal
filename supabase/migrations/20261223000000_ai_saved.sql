-- Saved by Pal: every fresh AI answer is kept on the student's account (not just in the hidden cache),
-- linked to a subject or exam where it has one, so other screens can show it again without a new AI call.
create table if not exists public.ai_saved (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  feature    text not null check (feature in ('coach', 'explain', 'teach', 'exam-plan')),
  title      text not null check (char_length(title) between 1 and 200),
  subject_id uuid references public.subjects (id) on delete set null,
  exam_id    uuid references public.exams (id) on delete cascade,
  result     jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists ai_saved_user_idx on public.ai_saved (user_id, created_at desc);
create index if not exists ai_saved_subject_idx on public.ai_saved (user_id, subject_id);
alter table public.ai_saved enable row level security;
create policy "own saved read" on public.ai_saved for select using (user_id = auth.uid());
create policy "own saved write" on public.ai_saved for insert with check (user_id = auth.uid());
create policy "own saved delete" on public.ai_saved for delete using (user_id = auth.uid());
