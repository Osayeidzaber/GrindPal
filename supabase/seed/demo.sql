-- Demo data for judges. Sample data only: no real names.
-- 1. Sign up in the app as the demo student (e.g. demo@grindpal.test) and finish setup.
-- 2. Paste this in the Supabase SQL editor, set the email below, run. Re-running replaces the demo data.
do $$
declare
  uid uuid := (select id from auth.users where email = 'demo@grindpal.test');
  phy uuid; mat uuid; geo uuid; d date := current_date;
begin
  if uid is null then raise exception 'Sign up the demo account first.'; end if;
  delete from public.subjects where user_id = uid;   -- cascades topics, marks; tasks/exams keep null subject
  delete from public.tasks where user_id = uid;
  delete from public.exams where user_id = uid;
  delete from public.focus_sessions where user_id = uid;
  update public.profiles set nickname = 'Demo', onboarded = true, study_start = '18:30' where id = uid;

  insert into public.subjects (user_id, name, color, position, target_percent) values (uid, 'Physics', '#7C5CFF', 0, 80) returning id into phy;
  insert into public.subjects (user_id, name, color, position, target_percent) values (uid, 'Maths', '#3DDC97', 1, 85) returning id into mat;
  insert into public.subjects (user_id, name, color, position, target_percent) values (uid, 'Geography', '#FF8A3D', 2, 75) returning id into geo;

  insert into public.syllabus_topics (user_id, subject_id, title, position, status) values
    (uid, phy, 'Forces and motion', 0, 'covered'), (uid, phy, 'Energy', 1, 'in_progress'),
    (uid, phy, 'Waves', 2, 'not_started'), (uid, phy, 'Electricity', 3, 'not_started'),
    (uid, mat, 'Quadratics', 0, 'covered'), (uid, mat, 'Trigonometry', 1, 'in_progress'), (uid, mat, 'Probability', 2, 'not_started'),
    (uid, geo, 'Rivers', 0, 'in_progress'), (uid, geo, 'Climate', 1, 'not_started');

  insert into public.tasks (user_id, subject_id, title, type, due_date, est_minutes, priority) values
    (uid, mat, 'Trig worksheet, questions 1-12', 'homework', d + 1, 40, 1),
    (uid, phy, 'Read chapter 5: Energy', 'homework', d + 3, 25, 2),
    (uid, geo, 'River case study poster', 'project', d + 5, 60, 2),
    (uid, mat, 'Probability exercise 4B', 'homework', d + 5, 30, 2),
    (uid, phy, 'Lab write-up: pendulum', 'homework', d + 5, 45, 2);

  insert into public.exams (user_id, subject_id, title, exam_date) values (uid, phy, 'Physics mid-term', d + 6);

  insert into public.assessments (user_id, subject_id, name, score, max_score, taken_on) values
    (uid, phy, 'Unit 1 test', 62, 100, d - 40), (uid, phy, 'Unit 2 test', 68, 100, d - 25), (uid, phy, 'Quiz', 15, 20, d - 10),
    (uid, mat, 'Algebra test', 78, 100, d - 30), (uid, mat, 'Mock', 81, 100, d - 12),
    (uid, geo, 'Map skills', 30, 40, d - 20);

  -- Past study time (Geography left at zero so the balance check shows).
  insert into public.focus_sessions (user_id, subject_id, started_at, ended_at)
  select uid, case when g % 2 = 0 then phy else mat end,
         (d - g) + time '18:30', (d - g) + time '18:30' + make_interval(mins => 25 + (g * 7) % 30)
  from generate_series(1, 12) g;
end $$;
