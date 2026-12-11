-- Past papers (for O/A Level and other senior students): each paper attempt with its score, time taken,
-- the official grade thresholds the student copied from the board's table (optional), and a mistake log by topic.
create table public.past_papers (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  subject_id  uuid references public.subjects (id) on delete set null,
  board       text not null default 'cambridge' check (board in ('cambridge', 'edexcel', 'other')),
  code        text check (code is null or char_length(code) between 1 and 20),        -- e.g. 5054/22
  year        smallint not null check (year between 2000 and 2100),
  session     text not null check (session in ('may_june', 'oct_nov', 'feb_mar', 'jan')),
  paper       text not null check (char_length(paper) between 1 and 60),              -- e.g. "Paper 2"
  score       numeric(6, 1) check (score is null or score >= 0),
  max_score   numeric(6, 1) not null check (max_score > 0),
  minutes     smallint check (minutes is null or minutes between 1 and 600),          -- time actually taken
  limit_minutes smallint check (limit_minutes is null or limit_minutes between 1 and 600), -- the real paper's time
  thresholds  jsonb not null default '{}'::jsonb,                                      -- {"A*": 63, "A": 55, ...} raw marks
  mistakes    jsonb not null default '[]'::jsonb,                                      -- [{"topic": "Moments", "note": "...", "marks": 2}]
  done_on     date not null default current_date,
  created_at  timestamptz not null default now(),
  constraint score_le_max check (score is null or score <= max_score)
);
create index past_papers_user on public.past_papers (user_id, done_on desc);
alter table public.past_papers enable row level security;
create policy "owner reads" on public.past_papers for select using (public.can_read(user_id));
create policy "owner inserts" on public.past_papers for insert with check (user_id = auth.uid());
create policy "owner updates" on public.past_papers for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "owner deletes" on public.past_papers for delete using (user_id = auth.uid());
