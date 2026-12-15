-- Demo copy fixes: Sun-Thu timetable, varied focus session times, starter goals, small Geography session, no hardcoded Grade 10.
create or replace function public.start_demo(p_tz text default 'UTC')
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  tz text := case when exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz) then p_tz else 'UTC' end;
  d date;
  phy uuid; mat uuid; geo uuid;
  f record;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  if coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) is not true then raise exception 'Only demo accounts can be filled with sample data'; end if;
  if exists (select 1 from public.subjects where user_id = uid) then return; end if;
  d := (now() at time zone tz)::date;

  update public.profiles set nickname = 'Demo', onboarded = true, study_start = '18:30', timezone = tz where id = uid;

  insert into public.subjects (user_id, name, color, position, target_percent) values (uid, 'Physics', '#7C5CFF', 0, 80) returning id into phy;
  insert into public.subjects (user_id, name, color, position, target_percent) values (uid, 'Maths', '#3DDC97', 1, 85) returning id into mat;
  insert into public.subjects (user_id, name, color, position, target_percent) values (uid, 'Geography', '#FF8A3D', 2, 75) returning id into geo;

  -- Sun (0) to Thu (4) school week
  insert into public.timetable_slots (user_id, subject_id, day_of_week, start_time, end_time, room) values
    (uid, mat, 0, '08:30', '09:30', 'R12'), (uid, phy, 0, '10:00', '11:00', 'Lab 2'), (uid, geo, 0, '13:00', '14:00', 'R5'),
    (uid, phy, 1, '08:30', '09:30', 'Lab 2'), (uid, mat, 1, '11:00', '12:00', 'R12'),
    (uid, geo, 2, '08:30', '09:30', 'R5'), (uid, mat, 2, '10:00', '11:00', 'R12'), (uid, phy, 2, '13:00', '14:00', 'Lab 2'),
    (uid, mat, 3, '08:30', '09:30', 'R12'), (uid, geo, 3, '11:00', '12:00', 'R5'),
    (uid, phy, 4, '08:30', '09:30', 'Lab 2'), (uid, mat, 4, '10:00', '11:00', 'R12');

  insert into public.past_papers (user_id, subject_id, board, code, year, session, paper, score, max_score, minutes, limit_minutes, thresholds, mistakes, done_on) values
    (uid, phy, 'cambridge', '0625/42', 2024, 'may_june', 'Paper 4 Theory', 52, 80, 72, 75, '{"A":58,"B":47,"C":37}',
      '[{"topic":"Energy","note":"Forgot efficiency formula","marks":4},{"topic":"Waves","note":"Mixed up frequency and wavelength","marks":3}]', d - 7),
    (uid, phy, 'cambridge', '0625/41', 2023, 'oct_nov', 'Paper 4 Theory', 58, 80, 70, 75, '{"A":57,"B":46,"C":36}',
      '[{"topic":"Energy","note":"Units in power question","marks":2}]', d - 3),
    (uid, mat, 'cambridge', '0580/42', 2024, 'may_june', 'Paper 4 Extended', 96, 130, 140, 150, '{"A":102,"B":82,"C":62}',
      '[{"topic":"Trigonometry","note":"Sine rule ambiguous case","marks":5},{"topic":"Probability","note":"Tree diagram without replacement","marks":3}]', d - 2);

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

  -- Varied evening start times (16:40 - 20:10), plus a short 15m Geography session so Geography isn't 0m
  insert into public.focus_sessions (user_id, subject_id, started_at, ended_at)
  select uid,
         case when g = 5 then geo when g % 2 = 0 then phy else mat end,
         ((d - g) + time '16:40' + make_interval(mins => (g * 43) % 210)) at time zone tz,
         ((d - g) + time '16:40' + make_interval(mins => ((g * 43) % 210) + case when g = 5 then 15 else 25 + (g * 7) % 30 end)) at time zone tz
  from generate_series(1, 12) g;

  -- Starter goals so /goals has live progress out of the box
  insert into public.goals (user_id, title, kind, target, period_start, period_end) values
    (uid, 'Study 4 hours this week', 'study_minutes', 240, d - 6, d),
    (uid, 'Finish 5 homework tasks', 'tasks', 5, d - 6, d + 6);

  insert into public.flashcards (user_id, subject_id, topic, front, back, box, due_on, source) values
    (uid, phy, 'Energy', 'Efficiency formula', 'Efficiency $= \frac{\text{useful output}}{\text{total input}} \times 100\%$', 1, d, 'manual'),
    (uid, phy, 'Energy', 'Kinetic energy', '$E_k = \frac{1}{2}mv^2$', 1, d, 'manual'),
    (uid, phy, 'Electricity', 'Ohm''s law', '$V = IR$', 2, d, 'manual'),
    (uid, phy, 'Waves', 'Wave speed', '$v = f\lambda$', 1, d, 'manual'),
    (uid, mat, 'Trigonometry', 'Sine rule', '$\frac{a}{\sin A} = \frac{b}{\sin B}$', 1, d, 'manual'),
    (uid, mat, 'Quadratics', 'Quadratic formula', '$x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}$', 2, d + 2, 'manual'),
    (uid, geo, 'Rivers', 'What is a meander?', 'A bend in a river, made by erosion on the outside and deposition on the inside.', 1, d, 'manual');

  for f in select p.id from public.profiles p join auth.users u on u.id = p.id
           where u.email in ('nova@grindpal.test', 'rift@grindpal.test', 'pixel@grindpal.test')
  loop
    insert into public.friendships (requester_id, addressee_id, status) values (f.id, uid, 'accepted') on conflict do nothing;
  end loop;
end $$;
revoke all on function public.start_demo(text) from public, anon;
grant execute on function public.start_demo(text) to authenticated;
