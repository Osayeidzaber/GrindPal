-- GrindPal: game layer. XP + coins ledger, shop, study logs, companion, missions/achievements/boss rewards.
-- Rewards are written ONLY by triggers and security-definer functions, never directly by the app user.

-- ───────────────────────── Profile: companion + vibe ─────────────────────────
alter table public.profiles
  add column companion      text not null default 'kai' check (companion in ('kai', 'mochi', 'volt', 'sora')),
  add column companion_name text check (char_length(companion_name) between 1 and 24),
  -- formal = calm coach · fun = playful · brainrot = maximum meme energy (still school-safe)
  add column vibe           text not null default 'fun' check (vibe in ('formal', 'fun', 'brainrot')),
  add column equipped_skin  text,
  add column equipped_theme text,
  add column equipped_title text;

-- Weekly study target per subject (minutes), used for mastery + "what to study next"
alter table public.subjects add column weekly_minutes_target smallint not null default 120
  check (weekly_minutes_target between 0 and 3000);

-- ───────────────────────── Manual study log (studied without the timer) ─────────────────────────
create table public.study_logs (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  minutes    smallint not null check (minutes between 5 and 180),
  note       text check (char_length(note) <= 200),
  studied_on date not null default current_date,
  created_at timestamptz not null default now()
);
create index study_logs_user on public.study_logs (user_id, studied_on);

-- ───────────────────────── XP / coin ledger ─────────────────────────
create table public.xp_events (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  source     text not null check (source in ('task', 'focus', 'quiz', 'card', 'study_log', 'mission', 'achievement', 'boss', 'bonus')),
  ref        text not null,                 -- what earned it (task id, quiz id, mission key + date…)
  xp         integer not null check (xp between 0 and 1000),
  coins      integer not null default 0 check (coins between 0 and 500),
  label      text,
  subject_id uuid references public.subjects (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (user_id, source, ref)              -- each thing pays out once: no farming by toggling
);
create index xp_user_time on public.xp_events (user_id, created_at desc);

-- ───────────────────────── Shop ─────────────────────────
create table public.shop_items (
  key        text primary key,
  kind       text not null check (kind in ('skin', 'theme', 'title', 'consumable')),
  name       text not null,
  price      integer not null check (price > 0),
  min_level  smallint not null default 1
);
insert into public.shop_items (key, kind, name, price, min_level) values
  ('streak_freeze',   'consumable', 'Streak Freeze',            150, 1),
  ('skin_kai_ronin',  'skin',  'Kai: Midnight Ronin',           600, 3),
  ('skin_mochi_wiz',  'skin',  'Mochi: Grand Wizard',           600, 3),
  ('skin_volt_gold',  'skin',  'Volt: Golden Overclock',        600, 3),
  ('skin_sora_dawn',  'skin',  'Sora: Dawn Guardian',           600, 3),
  ('theme_neon',      'theme', 'Neon Arcade theme',             400, 2),
  ('theme_sakura',    'theme', 'Sakura Night theme',            400, 2),
  ('theme_terminal',  'theme', 'Hacker Terminal theme',         400, 4),
  ('title_grinder',   'title', 'Title: Certified Grinder',      250, 2),
  ('title_nocturnal', 'title', 'Title: 3 AM Scholar',           250, 3),
  ('title_sigma',     'title', 'Title: Sigma Student',          500, 5),
  ('title_final_boss','title', 'Title: The Final Boss',        1200, 10)
on conflict (key) do nothing;

create table public.inventory (
  user_id  uuid not null references public.profiles (id) on delete cascade,
  item_key text not null references public.shop_items (key),
  qty      integer not null default 0 check (qty >= 0),
  primary key (user_id, item_key)
);

create table public.purchases (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  item_key   text not null references public.shop_items (key),
  price      integer not null,
  created_at timestamptz not null default now()
);

-- Streak freezes spent on specific missed days (each day covered once)
create table public.streak_freezes_used (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day     date not null,
  primary key (user_id, day)
);

create table public.achievements (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  key         text not null,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, key)
);

-- ───────────────────────── Helpers ─────────────────────────
create or replace function public.award_xp(p_user uuid, p_source text, p_ref text, p_xp integer, p_coins integer,
                                           p_label text, p_subject uuid default null)
returns void language sql security definer set search_path = '' as $$
  insert into public.xp_events (user_id, source, ref, xp, coins, label, subject_id)
  values (p_user, p_source, p_ref, least(greatest(p_xp, 0), 1000), least(greatest(p_coins, 0), 500), left(p_label, 120), p_subject)
  on conflict (user_id, source, ref) do nothing;
$$;
revoke execute on function public.award_xp(uuid, text, text, integer, integer, text, uuid) from public, anon, authenticated;

create or replace function public.coin_balance(p_user uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select coalesce((select sum(coins) from public.xp_events where user_id = p_user), 0)::integer
       - coalesce((select sum(price) from public.purchases where user_id = p_user), 0)::integer;
$$;
revoke execute on function public.coin_balance(uuid) from public, anon, authenticated;

create or replace function public.my_coins()
returns integer language sql stable security definer set search_path = '' as $$
  select public.coin_balance(auth.uid());
$$;

-- ───────────────────────── Automatic rewards (triggers) ─────────────────────────
-- Task finished: 20 XP + effort bonus, +50% if on time. Pays once per task.
create or replace function public.reward_task()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_xp integer;
begin
  if new.status = 'done' and (tg_op = 'INSERT' or old.status <> 'done') and new.parent_task_id is null then
    v_xp := 20 + least(coalesce(new.est_minutes, 30), 120) / 2;
    if new.due_date is not null and current_date <= new.due_date then v_xp := (v_xp * 3) / 2; end if;
    perform public.award_xp(new.user_id, 'task', new.id::text, v_xp, v_xp / 5,
      'Quest cleared: ' || new.title, new.subject_id);
  elsif new.status = 'done' and (tg_op = 'INSERT' or old.status <> 'done') then
    perform public.award_xp(new.user_id, 'task', new.id::text, 5, 1, 'Step done: ' || new.title, new.subject_id);
  end if;
  return new;
end $$;
create trigger tasks_reward after insert or update of status on public.tasks
  for each row execute function public.reward_task();

-- Focus session stopped: 2 XP per minute (max 200 per session).
create or replace function public.reward_focus()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.ended_at is not null and old.ended_at is null and new.minutes >= 1 then
    perform public.award_xp(new.user_id, 'focus', new.id::text, least(new.minutes * 2, 200), least(new.minutes / 3, 60),
      'Focus: ' || new.minutes || ' min', new.subject_id);
  end if;
  return new;
end $$;
create trigger focus_reward after update of ended_at on public.focus_sessions
  for each row execute function public.reward_focus();

-- Quiz: 10 XP per correct answer (15 in hard mode). First attempt of each quiz only.
create or replace function public.reward_quiz()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_mode public.quiz_mode; v_subject uuid; v_per integer;
begin
  select mode, subject_id into v_mode, v_subject from public.quizzes where id = new.quiz_id;
  v_per := case when v_mode = 'hard' then 15 else 10 end;
  perform public.award_xp(new.user_id, 'quiz', new.quiz_id::text, new.score * v_per, new.score * 2,
    case when v_mode = 'hard' then 'Hard quiz: ' else 'Quiz: ' end || new.score || '/' || new.total, v_subject);
  return new;
end $$;
create trigger quiz_reward after insert on public.quiz_attempts
  for each row execute function public.reward_quiz();

-- Flashcard reviewed: 2 XP, once per card per day.
create or replace function public.reward_card()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.due_on is distinct from old.due_on then
    perform public.award_xp(new.user_id, 'card', new.id::text || ':' || current_date, 2, 0, 'Flashcard review', new.subject_id);
  end if;
  return new;
end $$;
create trigger card_reward after update of due_on on public.flashcards
  for each row execute function public.reward_card();

-- Manual study log: 1 XP per minute, max 120 XP per day from logs (the timer is worth more).
create or replace function public.reward_study_log()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_today integer; v_xp integer;
begin
  select coalesce(sum(xp), 0) into v_today from public.xp_events
   where user_id = new.user_id and source = 'study_log' and created_at::date = current_date;
  v_xp := greatest(0, least(new.minutes, 120 - v_today));
  perform public.award_xp(new.user_id, 'study_log', new.id::text, v_xp, v_xp / 4, 'Studied ' || new.minutes || ' min', new.subject_id);
  return new;
end $$;
create trigger study_log_reward after insert on public.study_logs
  for each row execute function public.reward_study_log();

-- ───────────────────────── Claims (missions, achievements, bosses) ─────────────────────────
-- The app checks the goal was met, then calls this. Capped so it can't be used to mint rewards:
-- fixed sources, max 300 XP / 60 coins per claim, max 12 claims per day, each ref once.
create or replace function public.claim_reward(p_source text, p_ref text, p_xp integer, p_coins integer, p_label text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_today integer; v_rows integer;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if p_source not in ('mission', 'achievement', 'boss') then raise exception 'Bad source'; end if;
  select count(*) into v_today from public.xp_events
   where user_id = auth.uid() and source in ('mission', 'achievement', 'boss') and created_at > now() - interval '1 day';
  if v_today >= 12 then raise exception 'Daily claim limit'; end if;
  insert into public.xp_events (user_id, source, ref, xp, coins, label)
  values (auth.uid(), p_source, left(p_ref, 120), least(greatest(p_xp, 0), 300), least(greatest(p_coins, 0), 60), left(p_label, 120))
  on conflict (user_id, source, ref) do nothing;
  get diagnostics v_rows = row_count;
  if p_source = 'achievement' and v_rows > 0 then
    insert into public.achievements (user_id, key) values (auth.uid(), left(p_ref, 80)) on conflict do nothing;
  end if;
  return v_rows > 0;
end $$;
revoke execute on function public.claim_reward(text, text, integer, integer, text) from anon;

-- Buy with coins. Price and level gate come from the shop table, never from the caller.
create or replace function public.buy_item(p_item text)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_item public.shop_items; v_balance integer;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select * into v_item from public.shop_items where key = p_item;
  if v_item.key is null then raise exception 'No such item'; end if;
  -- level is recomputed from XP here rather than trusted from the caller
  if (select coalesce(sum(xp), 0) from public.xp_events where user_id = auth.uid())
       < 50 * (v_item.min_level - 1) * v_item.min_level then
    raise exception 'Level too low';
  end if;
  if v_item.kind <> 'consumable' and exists (select 1 from public.inventory where user_id = auth.uid() and item_key = p_item and qty > 0) then
    raise exception 'Already owned';
  end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  v_balance := public.coin_balance(auth.uid());
  if v_balance < v_item.price then raise exception 'Not enough coins'; end if;
  insert into public.purchases (user_id, item_key, price) values (auth.uid(), p_item, v_item.price);
  insert into public.inventory (user_id, item_key, qty) values (auth.uid(), p_item, 1)
  on conflict (user_id, item_key) do update set qty = public.inventory.qty + 1;
  return v_balance - v_item.price;
end $$;
revoke execute on function public.buy_item(text) from anon;

-- Spend one streak freeze on a missed day.
create or replace function public.use_streak_freeze(p_day date)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if p_day >= current_date or p_day < current_date - 30 then return false; end if;
  if exists (select 1 from public.streak_freezes_used where user_id = auth.uid() and day = p_day) then return true; end if;
  update public.inventory set qty = qty - 1 where user_id = auth.uid() and item_key = 'streak_freeze' and qty > 0;
  if not found then return false; end if;
  insert into public.streak_freezes_used (user_id, day) values (auth.uid(), p_day);
  return true;
end $$;
revoke execute on function public.use_streak_freeze(date) from anon;

-- ───────────────────────── RLS ─────────────────────────
alter table public.study_logs          enable row level security;
alter table public.xp_events           enable row level security;
alter table public.shop_items          enable row level security;
alter table public.inventory           enable row level security;
alter table public.purchases           enable row level security;
alter table public.streak_freezes_used enable row level security;
alter table public.achievements        enable row level security;

create policy "owner reads" on public.study_logs for select using (user_id = auth.uid());
create policy "owner inserts" on public.study_logs for insert with check (user_id = auth.uid());
create policy "owner deletes" on public.study_logs for delete using (user_id = auth.uid());

create policy "owner reads" on public.xp_events           for select using (user_id = auth.uid());
create policy "owner reads" on public.inventory           for select using (user_id = auth.uid());
create policy "owner reads" on public.purchases           for select using (user_id = auth.uid());
create policy "owner reads" on public.streak_freezes_used for select using (user_id = auth.uid());
create policy "owner reads" on public.achievements        for select using (user_id = auth.uid());
create policy "anyone signed in reads" on public.shop_items for select using (auth.uid() is not null);

-- Ledger tables are read-only for users: only the functions above write them.
revoke insert, update, delete on public.xp_events, public.inventory, public.purchases,
  public.streak_freezes_used, public.achievements, public.shop_items from anon, authenticated;
-- Deleting a study log must not refund its XP to be re-earned: XP stays (unique ref), log goes.
