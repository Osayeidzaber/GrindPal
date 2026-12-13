-- Demo copies: "Try the demo" gives every visitor their OWN temporary account (Supabase anonymous sign-in)
-- filled with fresh sample data, so nothing one visitor does reaches the next. Plus "View as parent" for students.

-- 1. The parent/teacher view, split so a student can preview it on their own data.
create or replace function public._student_view(p_student uuid, p_days integer, p_role text, p_linked_at timestamptz)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_tz   text;
  v_today date;
  v_from date;
  v_days integer := least(greatest(coalesce(p_days, 14), 7), 60);
begin
  select coalesce(timezone, 'UTC') into v_tz from public.profiles where id = p_student;
  v_tz := coalesce(v_tz, 'UTC');
  v_today := (now() at time zone v_tz)::date;
  v_from := v_today - (v_days - 1);

  return jsonb_build_object(
    'viewer', jsonb_build_object('role', p_role, 'linkedAt', p_linked_at),
    'student', (select jsonb_build_object('nickname', p.nickname, 'grade', p.grade) from public.profiles p where p.id = p_student),
    'today', v_today,
    'daily', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'date', d::date,
        'studyMinutes', coalesce((select sum(f.minutes) from public.focus_sessions f
                                   where f.user_id = p_student and f.ended_at is not null
                                     and (f.started_at at time zone v_tz)::date = d::date), 0),
        'tasksDone', (select count(*) from public.tasks t
                       where t.user_id = p_student and t.status = 'done'
                         and (t.completed_at at time zone v_tz)::date = d::date)
      ) order by d), '[]'::jsonb)
      from generate_series(v_from, v_today, interval '1 day') d
    ),
    'focusSessions', (
      select coalesce(jsonb_agg(x order by x->>'startedAt' desc), '[]'::jsonb) from (
        select jsonb_build_object('startedAt', f.started_at, 'minutes', f.minutes, 'subject', s.name, 'color', s.color) x
        from public.focus_sessions f left join public.subjects s on s.id = f.subject_id
        where f.user_id = p_student and f.ended_at is not null and f.started_at >= v_from
        order by f.started_at desc limit 12
      ) q
    ),
    'subjects', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', s.id, 'name', s.name, 'color', s.color, 'targetPercent', s.target_percent,
        'studyMinutes', coalesce((select sum(f.minutes) from public.focus_sessions f
                                   where f.user_id = p_student and f.subject_id = s.id and f.ended_at is not null and f.started_at >= v_from), 0),
        'assessments', coalesce((select jsonb_agg(jsonb_build_object(
                                   'percent', round(100 * a.score / a.max_score, 1), 'weight', a.weight, 'takenOn', a.taken_on) order by a.taken_on, a.created_at)
                                 from public.assessments a where a.user_id = p_student and a.subject_id = s.id), '[]'::jsonb)
      ) order by s.position, s.name), '[]'::jsonb)
      from public.subjects s where s.user_id = p_student
    ),
    'quizScores', (
      select coalesce(jsonb_agg(jsonb_build_object('date', (q.created_at at time zone v_tz)::date,
                                                   'percent', round(100.0 * q.score / greatest(q.total, 1)),
                                                   'mode', z.mode) order by q.created_at), '[]'::jsonb)
      from public.quiz_attempts q join public.quizzes z on z.id = q.quiz_id
      where q.user_id = p_student and q.created_at >= v_today - 60
    ),
    'tasks', jsonb_build_object(
      'open', (select count(*) from public.tasks t where t.user_id = p_student and t.status <> 'done' and t.parent_task_id is null),
      'overdue', (select count(*) from public.tasks t where t.user_id = p_student and t.status <> 'done' and t.parent_task_id is null and t.due_date < v_today),
      'dueThisWeek', (select count(*) from public.tasks t where t.user_id = p_student and t.status <> 'done' and t.parent_task_id is null and t.due_date between v_today and v_today + 6)
    ),
    'exams', (
      select coalesce(jsonb_agg(jsonb_build_object('title', e.title, 'date', e.exam_date, 'subject', s.name, 'color', s.color) order by e.exam_date), '[]'::jsonb)
      from public.exams e left join public.subjects s on s.id = e.subject_id
      where e.user_id = p_student and e.exam_date >= v_today and e.exam_date <= v_today + 45
    )
  );
end $$;
revoke all on function public._student_view(uuid, integer, text, timestamptz) from public, anon, authenticated;

create or replace function public.guardian_student_view(p_student uuid, p_days integer default 14)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_link public.guardian_links;
begin
  if auth.uid() is null then return null; end if;
  select * into v_link from public.guardian_links where student_id = p_student and adult_id = auth.uid();
  if v_link.id is null then return null; end if;
  return public._student_view(p_student, p_days, v_link.role, v_link.created_at);
end $$;
revoke all on function public.guardian_student_view(uuid, integer) from public, anon;
grant execute on function public.guardian_student_view(uuid, integer) to authenticated;

-- "View as parent": exactly what a linked parent would see, for the signed-in student's own data. Read-only.
create or replace function public.my_parent_preview(p_days integer default 14)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then return null; end if;
  if (select role from public.profiles where id = auth.uid()) <> 'student' then return null; end if;
  return public._student_view(auth.uid(), p_days, 'parent', now());
end $$;
revoke all on function public.my_parent_preview(integer) from public, anon;
grant execute on function public.my_parent_preview(integer) to authenticated;

-- 2. Fill the caller's own demo copy. Only for anonymous (demo) accounts, and only once.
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
  if exists (select 1 from public.subjects where user_id = uid) then return; end if; -- already filled
  d := (now() at time zone tz)::date;

  update public.profiles set nickname = 'Demo', onboarded = true, study_start = '18:30', timezone = tz, grade = 10 where id = uid;

  insert into public.subjects (user_id, name, color, position, target_percent) values (uid, 'Physics', '#7C5CFF', 0, 80) returning id into phy;
  insert into public.subjects (user_id, name, color, position, target_percent) values (uid, 'Maths', '#3DDC97', 1, 85) returning id into mat;
  insert into public.subjects (user_id, name, color, position, target_percent) values (uid, 'Geography', '#FF8A3D', 2, 75) returning id into geo;

  insert into public.timetable_slots (user_id, subject_id, day_of_week, start_time, end_time, room) values
    (uid, mat, 1, '08:30', '09:30', 'R12'), (uid, phy, 1, '10:00', '11:00', 'Lab 2'), (uid, geo, 1, '13:00', '14:00', 'R5'),
    (uid, phy, 2, '08:30', '09:30', 'Lab 2'), (uid, mat, 2, '11:00', '12:00', 'R12'),
    (uid, geo, 3, '08:30', '09:30', 'R5'), (uid, mat, 3, '10:00', '11:00', 'R12'), (uid, phy, 3, '13:00', '14:00', 'Lab 2'),
    (uid, mat, 4, '08:30', '09:30', 'R12'), (uid, geo, 4, '11:00', '12:00', 'R5'),
    (uid, phy, 5, '08:30', '09:30', 'Lab 2'), (uid, mat, 5, '10:00', '11:00', 'R12');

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

  -- Study history on 12 of the last 14 days (Geography left at zero so the balance check shows). Times are
  -- in the visitor's own time zone, so "today" and the streak line up with what Today shows.
  insert into public.focus_sessions (user_id, subject_id, started_at, ended_at)
  select uid, case when g % 2 = 0 then phy else mat end,
         ((d - g) + time '18:30') at time zone tz,
         ((d - g) + time '18:30' + make_interval(mins => 25 + (g * 7) % 30)) at time zone tz
  from generate_series(1, 12) g;

  -- Flashcards, some due today, so "Review flashcards" has something to show.
  insert into public.flashcards (user_id, subject_id, topic, front, back, box, due_on, source) values
    (uid, phy, 'Energy', 'Efficiency formula', 'Efficiency $= \frac{\text{useful output}}{\text{total input}} \times 100\%$', 1, d, 'manual'),
    (uid, phy, 'Energy', 'Kinetic energy', '$E_k = \frac{1}{2}mv^2$', 1, d, 'manual'),
    (uid, phy, 'Electricity', 'Ohm''s law', '$V = IR$', 2, d, 'manual'),
    (uid, phy, 'Waves', 'Wave speed', '$v = f\lambda$', 1, d, 'manual'),
    (uid, mat, 'Trigonometry', 'Sine rule', '$\frac{a}{\sin A} = \frac{b}{\sin B}$', 1, d, 'manual'),
    (uid, mat, 'Quadratics', 'Quadratic formula', '$x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}$', 2, d + 2, 'manual'),
    (uid, geo, 'Rivers', 'What is a meander?', 'A bend in a river, made by erosion on the outside and deposition on the inside.', 1, d, 'manual');

  -- The sample friends (seed/demo.sql makes them once), so Friends and the leaderboard have people in them.
  for f in select p.id from public.profiles p join auth.users u on u.id = p.id
           where u.email in ('nova@grindpal.test', 'rift@grindpal.test', 'pixel@grindpal.test')
  loop
    insert into public.friendships (requester_id, addressee_id, status) values (f.id, uid, 'accepted') on conflict do nothing;
  end loop;
end $$;
revoke all on function public.start_demo(text) from public, anon;
grant execute on function public.start_demo(text) to authenticated;

-- 3. Demo copies are temporary: delete any older than a day (their data cascades with the profile).
create or replace function public.cleanup_demo_copies()
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  delete from auth.users where is_anonymous and created_at < now() - interval '1 day';
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.cleanup_demo_copies() from public, anon, authenticated;

select cron.schedule('gp-demo-cleanup', '17 3 * * *', $c$select public.cleanup_demo_copies()$c$);

-- 4. Focus: a session stopped in under a minute (a mis-tap, a quick pause) isn't study time. Don't save it as a
--    0-minute session that counts toward streaks and charts; remove it instead and return 0.
create or replace function public.stop_focus(p_id uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_minutes integer;
begin
  update public.focus_sessions
     set ended_at = greatest(started_at + interval '1 second', least(now(), started_at + interval '4 hours'))
   where id = p_id and user_id = auth.uid() and ended_at is null
  returning minutes into v_minutes;
  if v_minutes is null then raise exception 'Session not found or already stopped'; end if;
  if v_minutes < 1 then
    delete from public.focus_sessions where id = p_id and user_id = auth.uid();
    return 0;
  end if;
  return v_minutes;
end $$;
revoke execute on function public.stop_focus(uuid) from anon;
