-- Profile picture without photos (guide: "Do not collect ... photos"): the student picks a drawn avatar,
-- stored as "<pal mood>:<colour>", e.g. "grind:mint". Null = their initial.
alter table public.profiles add column if not exists avatar text
  check (avatar is null or avatar ~ '^[a-z]{3,12}:[a-z]{3,8}$');
