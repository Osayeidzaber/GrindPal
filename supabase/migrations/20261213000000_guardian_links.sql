-- Parent and teacher accounts (guide Level 3 "Multiple users"; Focus Mode "teachers and parents ... see the student's progress").
--
-- Model:
--   * Every account has a role: student (default), parent or teacher. It is set once at signup and can't be changed by the user.
--   * A STUDENT makes a short one-time link code (valid 24 h). A parent or teacher enters it to connect.
--   * Student tables keep their owner-only RLS. Adults get NO table access to student data: they read it only through
--     guardian_student_view(), which first checks a link exists between auth.uid() and that student.
--     So an adult can never see a student who hasn't linked them, and students never see each other.
--   * Either side can remove a link at any time.

-- ───────────── Roles ─────────────
alter table public.profiles add column role text not null default 'student'
  check (role in ('student', 'parent', 'teacher'));

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_role text := coalesce(new.raw_user_meta_data ->> 'role', 'student');
begin
  if v_role not in ('student', 'parent', 'teacher') then v_role := 'student'; end if;
  insert into public.profiles (id, nickname, grade, role)
  values (
    new.id,
    left(coalesce(nullif(new.raw_user_meta_data ->> 'nickname', ''), case v_role when 'student' then 'Student' else 'Guardian' end), 40),
    case when v_role = 'student' then nullif(new.raw_user_meta_data ->> 'grade', '')::smallint end,
    v_role
  );
  return new;
end $$;

-- A user can never change their own role (only signup or the service role sets it).
create or replace function public.profiles_lock_role()
returns trigger language plpgsql as $$
begin
  if new.role is distinct from old.role and current_user in ('authenticated', 'anon') then
    raise exception 'Role cannot be changed';
  end if;
  return new;
end $$;
create trigger profiles_lock_role before update on public.profiles
  for each row execute function public.profiles_lock_role();

create or replace function public.my_role()
returns text language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = auth.uid();
$$;
revoke all on function public.my_role() from public, anon;
grant execute on function public.my_role() to authenticated;

-- ───────────── Links ─────────────
create table public.guardian_links (
  id         uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  adult_id   uuid not null references public.profiles (id) on delete cascade,
  role       text not null check (role in ('parent', 'teacher')),
  created_at timestamptz not null default now(),
  unique (student_id, adult_id),
  check (student_id <> adult_id)
);
create index guardian_links_adult on public.guardian_links (adult_id);
alter table public.guardian_links enable row level security;
create policy "see my links" on public.guardian_links for select
  using (student_id = auth.uid() or adult_id = auth.uid());
create policy "remove my links" on public.guardian_links for delete
  using (student_id = auth.uid() or adult_id = auth.uid());
-- No insert policy/grant: links are only made by redeem_link_code().
revoke all on public.guardian_links from anon, authenticated;
grant select, delete on public.guardian_links to authenticated;

-- One-time codes. Students never read this table directly; create_link_code() returns the code.
create table public.link_codes (
  code       text primary key check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  student_id uuid not null references public.profiles (id) on delete cascade,
  expires_at timestamptz not null default now() + interval '24 hours',
  created_at timestamptz not null default now()
);
create index link_codes_student on public.link_codes (student_id);
alter table public.link_codes enable row level security;
revoke all on public.link_codes from anon, authenticated;

-- Student: make a new code (replaces any earlier unused one).
create or replace function public.create_link_code()
returns table (code text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  v_alpha constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- no 0/O/1/I
  v_code text;
  v_try int := 0;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if (select role from public.profiles where id = auth.uid()) <> 'student' then raise exception 'Only students make codes'; end if;
  if (select count(*) from public.guardian_links where student_id = auth.uid()) >= 10 then raise exception 'Link limit reached'; end if;
  delete from public.link_codes lc where lc.student_id = auth.uid() or lc.expires_at < now();
  loop
    v_code := '';
    for i in 1..8 loop
      v_code := v_code || substr(v_alpha, 1 + floor(random() * 32)::int, 1);
    end loop;
    begin
      insert into public.link_codes (code, student_id) values (v_code, auth.uid());
      exit;
    exception when unique_violation then
      v_try := v_try + 1;
      if v_try > 5 then raise; end if;
    end;
  end loop;
  return query select lc.code, lc.expires_at from public.link_codes lc where lc.code = v_code;
end $$;
revoke all on function public.create_link_code() from public, anon;
grant execute on function public.create_link_code() to authenticated;

-- Parent/teacher: connect using a student's code. Returns the student's nickname.
create or replace function public.redeem_link_code(p_code text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_role text;
  v_student uuid;
  v_name text;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select role into v_role from public.profiles where id = auth.uid();
  if v_role not in ('parent', 'teacher') then raise exception 'Only parent or teacher accounts can link'; end if;

  select lc.student_id into v_student from public.link_codes lc
   where lc.code = upper(replace(trim(p_code), ' ', '')) and lc.expires_at > now();
  if v_student is null then raise exception 'Invalid or expired code'; end if;
  if (select count(*) from public.guardian_links where adult_id = auth.uid()) >= 60 then raise exception 'Student limit reached'; end if;

  insert into public.guardian_links (student_id, adult_id, role) values (v_student, auth.uid(), v_role)
  on conflict (student_id, adult_id) do nothing;
  delete from public.link_codes where code = upper(replace(trim(p_code), ' ', ''));
  select nickname into v_name from public.profiles where id = v_student;
  return v_name;
end $$;
revoke all on function public.redeem_link_code(text) from public, anon;
grant execute on function public.redeem_link_code(text) to authenticated;

-- Student: the adults linked to me (name + role only).
create or replace function public.my_guardians()
returns table (link_id uuid, nickname text, role text, linked_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select g.id, p.nickname, g.role, g.created_at
  from public.guardian_links g join public.profiles p on p.id = g.adult_id
  where g.student_id = auth.uid()
  order by g.created_at;
$$;
revoke all on function public.my_guardians() from public, anon;
grant execute on function public.my_guardians() to authenticated;

-- Parent/teacher: my linked students with this week's headline numbers.
create or replace function public.my_students()
returns table (link_id uuid, student_id uuid, nickname text, grade smallint, linked_at timestamptz,
               week_minutes bigint, week_done bigint, overdue bigint, next_exam_title text, next_exam_date date)
language sql stable security definer set search_path = '' as $$
  select g.id, p.id, p.nickname, p.grade, g.created_at,
    (select coalesce(sum(f.minutes), 0) from public.focus_sessions f
      where f.user_id = p.id and f.ended_at is not null and f.started_at >= now() - interval '7 days'),
    (select count(*) from public.tasks t where t.user_id = p.id and t.status = 'done' and t.completed_at >= now() - interval '7 days'),
    (select count(*) from public.tasks t where t.user_id = p.id and t.status <> 'done' and t.parent_task_id is null
       and t.due_date < (now() at time zone p.timezone)::date),
    e.title, e.exam_date
  from public.guardian_links g
  join public.profiles p on p.id = g.student_id
  left join lateral (select x.title, x.exam_date from public.exams x
                      where x.user_id = p.id and x.exam_date >= (now() at time zone p.timezone)::date
                      order by x.exam_date limit 1) e on true
  where g.adult_id = auth.uid()
  order by p.nickname;
$$;
revoke all on function public.my_students() from public, anon;
grant execute on function public.my_students() to authenticated;

-- Parent/teacher: read-only progress for ONE linked student. Returns null unless auth.uid() is linked to them.
-- Totals, grades, focus time, test dates and quiz scores only: never notes, task text, friends or AI chats.
create or replace function public.guardian_student_view(p_student uuid, p_days integer default 14)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_link public.guardian_links;
  v_tz   text;
  v_today date;
  v_from date;
  v_days integer := least(greatest(coalesce(p_days, 14), 7), 60);
begin
  if auth.uid() is null then return null; end if;
  select * into v_link from public.guardian_links where student_id = p_student and adult_id = auth.uid();
  if v_link.id is null then return null; end if;

  select coalesce(timezone, 'UTC') into v_tz from public.profiles where id = p_student;
  v_tz := coalesce(v_tz, 'UTC');
  v_today := (now() at time zone v_tz)::date;
  v_from := v_today - (v_days - 1);

  return jsonb_build_object(
    'viewer', jsonb_build_object('role', v_link.role, 'linkedAt', v_link.created_at),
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
revoke all on function public.guardian_student_view(uuid, integer) from public, anon;
grant execute on function public.guardian_student_view(uuid, integer) to authenticated;

-- Parents/teachers must not appear in friend search or leaderboards: friend requests only between students.
create or replace function public.send_friend_request(p_code text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_other uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if (select role from public.profiles where id = auth.uid()) <> 'student' then raise exception 'No one has that code'; end if;
  select id into v_other from public.profiles where friend_code = upper(trim(p_code)) and role = 'student';
  if v_other is null then raise exception 'No one has that code'; end if;
  if v_other = auth.uid() then raise exception 'That is your own code'; end if;
  if (select count(*) from public.friendships where requester_id = auth.uid() or addressee_id = auth.uid()) >= 100 then
    raise exception 'Friend limit reached';
  end if;
  if exists (select 1 from public.friendships where requester_id = v_other and addressee_id = auth.uid()) then
    update public.friendships set status = 'accepted' where requester_id = v_other and addressee_id = auth.uid();
    return 'accepted';
  end if;
  insert into public.friendships (requester_id, addressee_id) values (auth.uid(), v_other) on conflict do nothing;
  return 'pending';
end $$;
