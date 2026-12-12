-- Indexes for lists the redesigned pages sort or filter (Study space notes, quizzes per subject, subject order).
-- Every query is already scoped to user_id by RLS and by the route, so user_id leads each index.
create index if not exists notes_user_updated on public.notes (user_id, updated_at desc);
create index if not exists quizzes_user_subject_created on public.quizzes (user_id, subject_id, created_at desc);
create index if not exists subjects_user_position on public.subjects (user_id, position);
