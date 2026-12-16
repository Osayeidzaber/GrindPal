create table public.ai_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  feature text not null check (length(feature) <= 40),
  outcome text not null check (outcome in ('cached', 'ok', 'failed')),
  tokens integer not null default 0 check (tokens >= 0),
  created_at timestamptz not null default now()
);
create index ai_events_user_time on public.ai_events (user_id, created_at desc);
alter table public.ai_events enable row level security;
create policy "own events read" on public.ai_events for select using (user_id = auth.uid());
create policy "own events write" on public.ai_events for insert with check (user_id = auth.uid());
