-- Focus XP was only paid when a running session was stopped (UPDATE of ended_at). Sessions inserted already
-- finished (the demo seed in start_demo) never earned points, so every demo leaderboard showed 0 pts.
-- Safe to add: students can't insert focus_sessions (insert is revoked); only security-definer functions do.
create or replace function public.reward_focus_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.ended_at is not null and new.minutes >= 1 then
    perform public.award_xp(new.user_id, 'focus', new.id::text, least(new.minutes * 2, 200), least(new.minutes / 3, 60),
      'Focus: ' || new.minutes || ' min', new.subject_id);
  end if;
  return new;
end $$;
revoke execute on function public.reward_focus_insert() from public, anon, authenticated;

drop trigger if exists focus_reward_insert on public.focus_sessions;
create trigger focus_reward_insert after insert on public.focus_sessions
  for each row execute function public.reward_focus_insert();

-- Backfill the demo copies that already exist (award_xp ignores sessions that were already paid).
select public.award_xp(f.user_id, 'focus', f.id::text, least(f.minutes * 2, 200), least(f.minutes / 3, 60),
  'Focus: ' || f.minutes || ' min', f.subject_id)
from public.focus_sessions f join auth.users u on u.id = f.user_id
where u.is_anonymous and f.ended_at is not null and f.minutes >= 1;
