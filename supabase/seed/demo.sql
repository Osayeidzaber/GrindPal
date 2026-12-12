-- Demo data for judges. Sample data only: no real names.
-- 1. Sign up in the app as the demo student (e.g. demo@grindpal.test) and finish setup.
-- 2. Paste this in the Supabase SQL editor, set the email below, run. Re-running replaces the demo data.
do $$
declare
  uid uuid := (select id from auth.users where email = 'demo@grindpal.test');
  phy uuid; mat uuid; geo uuid; d date := current_date;
begin
  if uid is null then raise exception 'Sign up the demo account first.'; end if;
  delete from public.subjects where user_id = uid;   -- cascades topics, assessments; tasks/exams keep null subject
  delete from public.tasks where user_id = uid;
  delete from public.exams where user_id = uid;
  delete from public.focus_sessions where user_id = uid;
  delete from public.xp_events where user_id = uid;       -- so re-running resets level and coins too
  delete from public.purchases where user_id = uid;
  delete from public.inventory where user_id = uid;
  delete from public.achievements where user_id = uid;
  delete from public.streak_freezes_used where user_id = uid;
  delete from public.past_papers where user_id = uid;
  update public.profiles set nickname = 'Demo', onboarded = true, study_start = '18:30' where id = uid;

  insert into public.subjects (user_id, name, color, position, target_percent) values (uid, 'Physics', '#7C5CFF', 0, 80) returning id into phy;
  insert into public.subjects (user_id, name, color, position, target_percent) values (uid, 'Maths', '#3DDC97', 1, 85) returning id into mat;
  insert into public.subjects (user_id, name, color, position, target_percent) values (uid, 'Geography', '#FF8A3D', 2, 75) returning id into geo;

  -- Weekly timetable (0 = Sunday), so the Planner calendar shows classes on each school day.
  insert into public.timetable_slots (user_id, subject_id, day_of_week, start_time, end_time, room) values
    (uid, mat, 1, '08:30', '09:30', 'R12'), (uid, phy, 1, '10:00', '11:00', 'Lab 2'), (uid, geo, 1, '13:00', '14:00', 'R5'),
    (uid, phy, 2, '08:30', '09:30', 'Lab 2'), (uid, mat, 2, '11:00', '12:00', 'R12'),
    (uid, geo, 3, '08:30', '09:30', 'R5'), (uid, mat, 3, '10:00', '11:00', 'R12'), (uid, phy, 3, '13:00', '14:00', 'Lab 2'),
    (uid, mat, 4, '08:30', '09:30', 'R12'), (uid, geo, 4, '11:00', '12:00', 'R5'),
    (uid, phy, 5, '08:30', '09:30', 'Lab 2'), (uid, mat, 5, '10:00', '11:00', 'R12');

  -- Past papers (senior feature), with mistakes so "where you lose marks" has data.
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

  -- Past study time (Geography left at zero so the balance check shows).
  insert into public.focus_sessions (user_id, subject_id, started_at, ended_at)
  select uid, case when g % 2 = 0 then phy else mat end,
         (d - g) + time '18:30', (d - g) + time '18:30' + make_interval(mins => 25 + (g * 7) % 30)
  from generate_series(1, 12) g;
end $$;

-- Demo friends (sample handles, no real people) with this week's activity, so Friends and Weekly Wrapped
-- have someone to compare against. They can't sign in: their password is random and never stored anywhere.
do $$
declare
  me uuid := (select id from auth.users where email = 'demo@grindpal.test');
  f record; fid uuid; d date := current_date;
begin
  if me is null then raise exception 'Sign up the demo account first.'; end if;
  for f in select * from (values
      ('nova@grindpal.test', 'Nova', 'mochi', 55, 9, 560),
      ('rift@grindpal.test', 'Rift', 'volt', 35, 5, 140),
      ('pixel@grindpal.test', 'Pixel', 'sora', 20, 2, 60)) as t(email, nick, pal, mins, done, bonus)
  loop
    fid := (select id from auth.users where email = f.email);
    if fid is null then
      fid := gen_random_uuid();
      insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
        confirmation_token, recovery_token, email_change_token_new, email_change)
      values ('00000000-0000-0000-0000-000000000000', fid, 'authenticated', 'authenticated', f.email,
        extensions.crypt(gen_random_uuid()::text, extensions.gen_salt('bf')), now(),
        '{"provider":"email","providers":["email"]}', jsonb_build_object('nickname', f.nick, 'role', 'student'), now(), now(), '', '', '', '');
    end if;
    update public.profiles set nickname = f.nick, companion = f.pal, onboarded = true where id = fid;
    delete from public.focus_sessions where user_id = fid;
    delete from public.xp_events where user_id = fid;
    delete from public.tasks where user_id = fid;
    delete from public.friendships where (requester_id = fid and addressee_id = me) or (requester_id = me and addressee_id = fid);

    insert into public.focus_sessions (user_id, started_at, ended_at)
    select fid, (d - g) + time '17:00', (d - g) + time '17:00' + make_interval(mins => f.mins + (g * 5) % 15)
    from generate_series(0, 5) g;
    insert into public.tasks (user_id, title, type, status, completed_at)
    select fid, 'Homework ' || g, 'homework', 'done', now() - make_interval(days => g % 6, hours => g)
    from generate_series(1, f.done) g;
    insert into public.xp_events (user_id, source, ref, xp, coins, label, created_at)
    values (fid, 'bonus', 'demo-week', f.bonus, 0, 'Demo week', now() - interval '2 days');
    insert into public.friendships (requester_id, addressee_id, status) values (fid, me, 'accepted');
  end loop;
end $$;

-- Sample parent linked to the demo student, so the Family view (/family) has someone to show.
-- Sign in as parent.demo@grindpal.test. Replace SET-PASSWORD-HERE below with PARENT_DEMO_PASSWORD from .env.local
-- before running (never commit the real value). Re-running keeps the account and refreshes the link.
do $$
declare
  me uuid := (select id from auth.users where email = 'demo@grindpal.test');
  pid uuid := (select id from auth.users where email = 'parent.demo@grindpal.test');
  pw text := 'SET-PASSWORD-HERE';
begin
  if me is null then raise exception 'Sign up the demo account first.'; end if;
  if pw = 'SET-PASSWORD-HERE' then raise exception 'Set the parent password first (PARENT_DEMO_PASSWORD in .env.local).'; end if;
  if pid is null then
    pid := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', pid, 'authenticated', 'authenticated', 'parent.demo@grindpal.test',
      extensions.crypt(pw, extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', '{"nickname":"Demo parent","role":"parent"}'::jsonb, now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, created_at, updated_at, last_sign_in_at)
    values (gen_random_uuid(), pid, pid::text, jsonb_build_object('sub', pid::text, 'email', 'parent.demo@grindpal.test', 'email_verified', true), 'email', now(), now(), now());
  else
    update auth.users set encrypted_password = extensions.crypt(pw, extensions.gen_salt('bf')) where id = pid;
  end if;
  update public.profiles set nickname = 'Demo parent', onboarded = true where id = pid;  -- role comes from the signup metadata
  delete from public.guardian_links where student_id = me and adult_id = pid;
  insert into public.guardian_links (student_id, adult_id, role) values (me, pid, 'parent');
end $$;
