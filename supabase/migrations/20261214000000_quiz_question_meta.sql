-- Audit fix (Dec 2026): /api/exams/[id]/plan embedded quizzes.questions in a PostgREST select,
-- but 20261210000000_init.sql deliberately revokes SELECT on that column, so the query always
-- failed with "permission denied" (HTTP 500). The exam planner only needs each question's
-- topic and which option is correct, so expose exactly that — never the question text,
-- options or explanations. Owner-only, like quiz_questions_public().
create or replace function public.quiz_question_meta(p_quiz uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(
    jsonb_agg(jsonb_build_object('answer_index', q -> 'answer_index', 'topic', q -> 'topic') order by ord),
    '[]'::jsonb)
  from public.quizzes z, jsonb_array_elements(z.questions) with ordinality as e(q, ord)
  where z.id = p_quiz and z.user_id = auth.uid();
$$;

revoke execute on function public.quiz_question_meta(uuid) from public, anon;
grant execute on function public.quiz_question_meta(uuid) to authenticated;
