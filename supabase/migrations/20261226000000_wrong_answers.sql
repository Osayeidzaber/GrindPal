-- Wrong answers list (Learn → Practice test). quizzes.questions holds the correct answers, so students can't
-- select it directly. This returns questions ONLY for tests the caller has already submitted (the submit
-- screen revealed those answers anyway), newest attempt first.
create or replace function public.my_submitted_quizzes(p_limit int default 40)
returns table (quiz_id uuid, subject_id uuid, answers jsonb, questions jsonb, attempted_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select a.quiz_id, z.subject_id, a.answers, z.questions, a.created_at
  from public.quiz_attempts a
  join public.quizzes z on z.id = a.quiz_id and z.user_id = a.user_id
  where a.user_id = auth.uid()
  order by a.created_at desc
  limit least(greatest(coalesce(p_limit, 40), 1), 100);
$$;

revoke execute on function public.my_submitted_quizzes(int) from public, anon;
grant execute on function public.my_submitted_quizzes(int) to authenticated;
