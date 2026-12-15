-- The sample friends (supabase/seed/demo.sql) were seeded before focus_reward_insert existed, so their finished
-- focus sessions never earned points and they showed 0 pts on every leaderboard. award_xp skips sessions already paid.
select public.award_xp(f.user_id, 'focus', f.id::text, least(f.minutes * 2, 200), least(f.minutes / 3, 60),
  'Focus: ' || f.minutes || ' min', f.subject_id)
from public.focus_sessions f join auth.users u on u.id = f.user_id
where u.email in ('nova@grindpal.test', 'rift@grindpal.test', 'pixel@grindpal.test')
  and f.ended_at is not null and f.minutes >= 1;
