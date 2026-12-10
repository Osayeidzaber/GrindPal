-- Focus: a planned length (custom timers) and a note on what was done.
-- Times stay database-only; students may write just these two columns on their own rows (RLS "owner updates").
alter table public.focus_sessions
  add column planned_minutes smallint check (planned_minutes between 1 and 240),
  add column note text check (char_length(note) <= 500);
grant update (planned_minutes, note) on public.focus_sessions to authenticated;
