-- New Supabase projects no longer grant table access to "authenticated" by default, so every query
-- failed with "permission denied" (shown in the app as "Profile not found").
-- Restore the default the earlier migrations assumed, then re-apply each of their restrictions.
-- RLS still limits every row to its owner; anon gets nothing.
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;

-- Re-apply the restrictions from 20261210000000..20261210030000 (the grant above undid them).
revoke select on public.quizzes from authenticated;
grant select (id, user_id, subject_id, topics, mode, seconds_per_question, model, created_at) on public.quizzes to authenticated;
revoke insert, update on public.quiz_attempts from authenticated;
revoke insert, update on public.focus_sessions from authenticated;
revoke all on public.rate_limits from authenticated;
revoke insert, update, delete on public.ai_usage from authenticated;
revoke insert, update, delete on public.xp_events, public.inventory, public.purchases,
  public.streak_freezes_used, public.achievements, public.shop_items from authenticated;
revoke insert, update, delete on public.friendships from authenticated;
