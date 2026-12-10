-- GrindPal: friends + leaderboard (kept simple).
-- Friends never get access to each other's rows: they only see a few totals through the functions below.

alter table public.profiles add column friend_code text unique
  default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
update public.profiles set friend_code = upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)) where friend_code is null;
alter table public.profiles alter column friend_code set not null;

create table public.friendships (
  requester_id uuid not null references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  status       text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at   timestamptz not null default now(),
  primary key (requester_id, addressee_id),
  check (requester_id <> addressee_id)
);
alter table public.friendships enable row level security;
create policy "see own friendships" on public.friendships for select
  using (requester_id = auth.uid() or addressee_id = auth.uid());
revoke insert, update, delete on public.friendships from anon, authenticated;

create or replace function public.are_friends(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.friendships
                 where status = 'accepted'
                   and ((requester_id = a and addressee_id = b) or (requester_id = b and addressee_id = a)));
$$;
revoke execute on function public.are_friends(uuid, uuid) from public, anon, authenticated;

-- Send a request by friend code. If they already asked you, it becomes accepted.
create or replace function public.send_friend_request(p_code text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_other uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select id into v_other from public.profiles where friend_code = upper(trim(p_code));
  if v_other is null then raise exception 'No one has that code'; end if;
  if v_other = auth.uid() then raise exception 'That is your own code'; end if;
  if (select count(*) from public.friendships where requester_id = auth.uid() or addressee_id = auth.uid()) >= 100 then
    raise exception 'Friend limit reached';
  end if;
  if exists (select 1 from public.friendships where requester_id = v_other and addressee_id = auth.uid()) then
    update public.friendships set status = 'accepted' where requester_id = v_other and addressee_id = auth.uid();
    return 'accepted';
  end if;
  insert into public.friendships (requester_id, addressee_id) values (auth.uid(), v_other) on conflict do nothing;
  return 'pending';
end $$;

create or replace function public.respond_friend_request(p_requester uuid, p_accept boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_accept then
    update public.friendships set status = 'accepted'
     where requester_id = p_requester and addressee_id = auth.uid() and status = 'pending';
  else
    delete from public.friendships where requester_id = p_requester and addressee_id = auth.uid() and status = 'pending';
  end if;
  return found;
end $$;

create or replace function public.remove_friend(p_other uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  delete from public.friendships
   where (requester_id = auth.uid() and addressee_id = p_other) or (requester_id = p_other and addressee_id = auth.uid());
  return found;
end $$;

-- Friends + pending requests, with nicknames only.
create or replace function public.my_friends()
returns table (user_id uuid, nickname text, companion text, status text, incoming boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.nickname, p.companion, f.status, (f.addressee_id = auth.uid())
  from public.friendships f
  join public.profiles p on p.id = case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end
  where f.requester_id = auth.uid() or f.addressee_id = auth.uid()
  order by f.status, p.nickname;
$$;

-- Leaderboard: me + accepted friends. Only totals: points, homework done, study minutes.
create or replace function public.friend_leaderboard(p_days integer default 7)
returns table (user_id uuid, nickname text, companion text, equipped_title text, is_me boolean,
               total_xp bigint, period_xp bigint, homework_done bigint, study_minutes bigint)
language sql stable security definer set search_path = '' as $$
  with people as (
    select auth.uid() as id
    union
    select case when requester_id = auth.uid() then addressee_id else requester_id end
      from public.friendships
     where status = 'accepted' and (requester_id = auth.uid() or addressee_id = auth.uid())
  ), since as (select now() - make_interval(days => least(greatest(p_days, 1), 365)) as t)
  select pr.id, pr.nickname, pr.companion, pr.equipped_title, pr.id = auth.uid(),
    coalesce((select sum(x.xp) from public.xp_events x where x.user_id = pr.id), 0),
    coalesce((select sum(x.xp) from public.xp_events x, since where x.user_id = pr.id and x.created_at >= since.t), 0),
    (select count(*) from public.tasks t, since where t.user_id = pr.id and t.status = 'done'
        and t.parent_task_id is null and t.completed_at >= since.t),
    coalesce((select sum(f.minutes) from public.focus_sessions f, since where f.user_id = pr.id and f.started_at >= since.t), 0)
      + coalesce((select sum(l.minutes) from public.study_logs l, since where l.user_id = pr.id and l.created_at >= since.t), 0)
  from people pe join public.profiles pr on pr.id = pe.id
  order by 7 desc, 6 desc;
$$;

-- Homework done per subject for me + friends (subjects matched by name, e.g. everyone's "Physics").
create or replace function public.friend_subject_board(p_days integer default 7)
returns table (subject text, user_id uuid, nickname text, is_me boolean, homework_done bigint)
language sql stable security definer set search_path = '' as $$
  with people as (
    select auth.uid() as id
    union
    select case when requester_id = auth.uid() then addressee_id else requester_id end
      from public.friendships
     where status = 'accepted' and (requester_id = auth.uid() or addressee_id = auth.uid())
  )
  select initcap(lower(trim(s.name))), pr.id, pr.nickname, pr.id = auth.uid(), count(t.id)
  from people pe
  join public.profiles pr on pr.id = pe.id
  join public.tasks t on t.user_id = pe.id and t.status = 'done' and t.parent_task_id is null
       and t.completed_at >= now() - make_interval(days => least(greatest(p_days, 1), 365))
  join public.subjects s on s.id = t.subject_id
  group by 1, 2, 3, 4
  order by 1, 5 desc;
$$;

revoke execute on function public.send_friend_request(text), public.respond_friend_request(uuid, boolean),
  public.remove_friend(uuid), public.my_friends(), public.friend_leaderboard(integer),
  public.friend_subject_board(integer) from anon;
