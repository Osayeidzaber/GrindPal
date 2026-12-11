-- Which curriculum the student follows, picked (optionally) during setup or in Settings.
-- Used to tailor guidance, e.g. which exam board's papers and grade rules Past papers shows first.
alter table public.profiles add column if not exists curriculum text
  check (curriculum is null or curriculum in ('cambridge', 'edexcel', 'ib', 'national_bd', 'other'));
