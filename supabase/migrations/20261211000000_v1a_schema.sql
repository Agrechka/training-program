-- v1a schema: the gym loop.
-- Decisions: D2 (atomic transitions), D7 (typed columns + CHECKs), D10 (sessions/week),
-- D11 (grip, repeaters, no negative kg), D13 (invite-only), OV-5/OV-6 (copied keys, dates),
-- comments requirement (profiles.visibility + can_view()).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  -- v1.2: 'public' lets signed-in users read and comment. v1 keeps everyone private.
  visibility text not null default 'private' check (visibility in ('public', 'private')),
  created_at timestamptz not null default now()
);

-- Invite-only sign-up (D13). No client access at all.
create table public.allowed_emails (
  email text primary key check (email = lower(email)),
  note text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- plan
create table public.plan_blocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  seq int not null,
  theme text not null check (theme in ('general', 'strength', 'power', 'endurance')),
  planned_weeks int not null default 4 check (planned_weeks between 1 and 12),
  rest_weeks_after int not null default 1 check (rest_weeks_after between 0 and 8),
  rough_goal text,
  status text not null default 'planned' check (status in ('planned', 'active', 'done', 'skipped')),
  unique (user_id, seq) deferrable initially deferred
);

create table public.pauses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  start_date date not null default current_date,
  end_date date,
  expected_end date,
  reason text,
  check (end_date is null or end_date >= start_date)
);
create unique index pauses_one_open on public.pauses (user_id) where end_date is null;

create table public.programs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  plan_block_id uuid unique references public.plan_blocks (id) on delete set null,
  name text not null,
  theme text not null check (theme in ('general', 'strength', 'power', 'endurance')),
  goal text not null check (length(trim(goal)) > 0),
  weeks int not null check (weeks between 1 and 12),
  start_date date not null default current_date,
  status text not null default 'active' check (status in ('active', 'completed')),
  completed_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index programs_one_active on public.programs (user_id) where status = 'active';

-- ---------------------------------------------------------------- exercises
create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.programs (id) on delete cascade,
  name text not null,
  -- Stable key across blocks so per-edge history carries over (OV-5), e.g. 'max-hang'.
  movement_key text not null check (movement_key ~ '^[a-z0-9-]+$'),
  type text not null check (type in ('TIMED', 'REPS', 'HANG', 'SESSION')),
  discipline text check (discipline in ('bouldering', 'rope')),
  grip text check (grip in ('half_crimp', 'open_hand', 'full_crimp', 'pinch', 'other')),
  coach_enabled boolean not null default true,
  sessions_per_week int not null default 1 check (sessions_per_week between 1 and 7),
  sort_order int not null default 0,
  -- Starting target (typed, D7)
  base_sets int, base_reps int, base_seconds int, base_added_kg numeric(4,1),
  base_edge_mm numeric(4,1), base_minutes int, base_on_s int, base_off_s int, base_reps_per_set int,
  check ((type = 'SESSION') = (discipline is not null)),
  check (grip is null or type = 'HANG')
);
create index exercises_program on public.exercises (program_id);
create index exercises_movement on public.exercises (movement_key, grip);

-- ---------------------------------------------------------------- week items
create table public.week_items (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.programs (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete cascade,
  week_no int not null check (week_no >= 1),
  session_no int not null default 1 check (session_no >= 1),
  type text not null,  -- copied from exercises by trigger; never set by clients
  target_sets int check (target_sets >= 1),
  target_reps int check (target_reps >= 1),
  target_seconds int check (target_seconds >= 1),
  target_added_kg numeric(4,1) check (target_added_kg >= 0),
  target_edge_mm numeric(4,1) check (target_edge_mm > 0),
  target_minutes int check (target_minutes >= 1),
  target_on_s int check (target_on_s >= 1),
  target_off_s int check (target_off_s >= 0),
  target_reps_per_set int check (target_reps_per_set >= 1),
  reason text,
  unique (exercise_id, week_no, session_no),
  check (
    case type
      when 'REPS' then target_sets is not null and target_reps is not null
      when 'HANG' then target_sets is not null and target_edge_mm is not null
        and (target_seconds is not null
             or (target_on_s is not null and target_off_s is not null and target_reps_per_set is not null))
      when 'TIMED' then target_minutes is not null or target_seconds is not null
      else true
    end
  )
);
create index week_items_program_week on public.week_items (program_id, week_no);

-- ---------------------------------------------------------------- logs
create table public.logs (
  id uuid primary key default gen_random_uuid(),
  week_item_id uuid not null unique references public.week_items (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete cascade, -- copied by trigger
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  done boolean not null default true,
  rpe int check (rpe between 1 and 10),
  actual_sets int check (actual_sets >= 0),
  actual_reps int check (actual_reps >= 0),
  actual_seconds int check (actual_seconds >= 0),
  actual_added_kg numeric(4,1) check (actual_added_kg >= 0),
  actual_edge_mm numeric(4,1) check (actual_edge_mm > 0),
  actual_minutes int check (actual_minutes >= 0),
  actual_on_s int check (actual_on_s >= 0),
  actual_off_s int check (actual_off_s >= 0),
  actual_reps_per_set int check (actual_reps_per_set >= 0),
  flexibility int check (flexibility between 1 and 5),
  note text,
  logged_at timestamptz not null default now(),
  check (not done or rpe is not null)
);
create index logs_exercise_edge on public.logs (exercise_id, actual_edge_mm);
create index logs_user on public.logs (user_id, logged_at desc);

-- ---------------------------------------------------------------- achievements
create table public.achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  program_id uuid references public.programs (id) on delete set null,
  date date not null default current_date,
  discipline text not null check (discipline in ('boulder', 'route')),
  name text not null,
  grade text not null,
  style text not null check (style in ('flash', 'onsight', 'redpoint', 'repeat')),
  note text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- week reviews
create table public.week_reviews (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.programs (id) on delete cascade,
  week_no int not null,
  stats jsonb not null default '{}',
  -- Documents read and written whole: rules/AI proposal, and the athlete's edits (OV-10).
  proposal jsonb not null default '[]',
  edited jsonb,
  ai_text text,
  goal_check text,
  ai_status text not null default 'none' check (ai_status in ('none', 'ok', 'failed')),
  status text not null default 'draft' check (status in ('draft', 'accepted')),
  version int not null default 0,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (program_id, week_no)
);

-- ================================================================ helpers
-- SECURITY DEFINER + empty search_path avoids RLS recursion (design pitfall).

create function public.program_owner(pid uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select user_id from public.programs where id = pid
$$;

create function public.owns_program(pid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.programs where id = pid and user_id = auth.uid())
$$;

create function public.owns_week_item(wid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.week_items w join public.programs p on p.id = w.program_id
    where w.id = wid and p.user_id = auth.uid())
$$;

-- Every read policy goes through this one function (v1.2 changes only this).
create function public.can_view(owner uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select owner = auth.uid()
$$;

-- ================================================================ triggers
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, split_part(coalesce(new.email, ''), '@', 1));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- week_items.type and program_id come from the exercise; type can't drift.
create function public.week_items_copy() returns trigger
language plpgsql security definer set search_path = '' as $$
declare e record;
begin
  select type, program_id into e from public.exercises where id = new.exercise_id;
  if e is null then raise exception 'exercise not found'; end if;
  new.type := e.type;
  new.program_id := e.program_id;
  return new;
end $$;
create trigger week_items_copy before insert or update of exercise_id, type, program_id
  on public.week_items for each row execute function public.week_items_copy();

-- logs.exercise_id comes from the week item.
create function public.logs_copy() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  select exercise_id into new.exercise_id from public.week_items where id = new.week_item_id;
  if new.exercise_id is null then raise exception 'week item not found'; end if;
  return new;
end $$;
create trigger logs_copy before insert or update of week_item_id, exercise_id
  on public.logs for each row execute function public.logs_copy();

-- ================================================================ RLS
alter table public.profiles enable row level security;
alter table public.allowed_emails enable row level security; -- no policies: no client access
alter table public.plan_blocks enable row level security;
alter table public.pauses enable row level security;
alter table public.programs enable row level security;
alter table public.exercises enable row level security;
alter table public.week_items enable row level security;
alter table public.logs enable row level security;
alter table public.achievements enable row level security;
alter table public.week_reviews enable row level security;

create policy profiles_read on public.profiles for select to authenticated using (public.can_view(id));
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy plan_blocks_read on public.plan_blocks for select to authenticated using (public.can_view(user_id));
create policy plan_blocks_write on public.plan_blocks for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy pauses_read on public.pauses for select to authenticated using (public.can_view(user_id));
create policy pauses_write on public.pauses for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy programs_read on public.programs for select to authenticated using (public.can_view(user_id));
create policy programs_write on public.programs for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy exercises_read on public.exercises for select to authenticated
  using (public.can_view(public.program_owner(program_id)));
create policy exercises_write on public.exercises for all to authenticated
  using (public.owns_program(program_id)) with check (public.owns_program(program_id));

create policy week_items_read on public.week_items for select to authenticated
  using (public.can_view(public.program_owner(program_id)));
create policy week_items_write on public.week_items for all to authenticated
  using (public.owns_program(program_id)) with check (public.owns_program(program_id));

create policy logs_read on public.logs for select to authenticated using (public.can_view(user_id));
create policy logs_write on public.logs for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.owns_week_item(week_item_id));

create policy achievements_read on public.achievements for select to authenticated using (public.can_view(user_id));
create policy achievements_write on public.achievements for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Weekly reviews stay private regardless of visibility.
create policy week_reviews_owner on public.week_reviews for all to authenticated
  using (public.owns_program(program_id)) with check (public.owns_program(program_id));

-- ================================================================ RPCs (D2)

-- Creates a program, its exercises and week 1 in one transaction.
-- p: {name, theme, goal, weeks, start_date?, plan_block_id?, exercises: [{name, movement_key, type,
--     discipline?, grip?, coach_enabled?, sessions_per_week?, target: {sets, reps, ...}}]}
create function public.create_program(p jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  pid uuid;
  e jsonb;
  eid uuid;
  i int := 0;
  s int;
  t jsonb;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into public.programs (name, theme, goal, weeks, start_date, plan_block_id)
  values (p->>'name', p->>'theme', p->>'goal', (p->>'weeks')::int,
          coalesce((p->>'start_date')::date, current_date), (p->>'plan_block_id')::uuid)
  returning id into pid;

  if p ? 'plan_block_id' and p->>'plan_block_id' is not null then
    update public.plan_blocks set status = 'active' where id = (p->>'plan_block_id')::uuid;
  end if;

  for e in select * from jsonb_array_elements(coalesce(p->'exercises', '[]')) loop
    t := coalesce(e->'target', '{}');
    insert into public.exercises (program_id, name, movement_key, type, discipline, grip, coach_enabled,
      sessions_per_week, sort_order, base_sets, base_reps, base_seconds, base_added_kg, base_edge_mm,
      base_minutes, base_on_s, base_off_s, base_reps_per_set)
    values (pid, e->>'name', e->>'movement_key', e->>'type', e->>'discipline', e->>'grip',
      coalesce((e->>'coach_enabled')::boolean, true), coalesce((e->>'sessions_per_week')::int, 1), i,
      (t->>'sets')::int, (t->>'reps')::int, (t->>'seconds')::int, (t->>'added_kg')::numeric,
      (t->>'edge_mm')::numeric, (t->>'minutes')::int, (t->>'on_s')::int, (t->>'off_s')::int,
      (t->>'reps_per_set')::int)
    returning id into eid;
    for s in 1 .. coalesce((e->>'sessions_per_week')::int, 1) loop
      insert into public.week_items (exercise_id, program_id, type, week_no, session_no, target_sets,
        target_reps, target_seconds, target_added_kg, target_edge_mm, target_minutes, target_on_s,
        target_off_s, target_reps_per_set, reason)
      values (eid, pid, '', 1, s, (t->>'sets')::int, (t->>'reps')::int, (t->>'seconds')::int,
        (t->>'added_kg')::numeric, (t->>'edge_mm')::numeric, (t->>'minutes')::int, (t->>'on_s')::int,
        (t->>'off_s')::int, (t->>'reps_per_set')::int, 'starting target');
    end loop;
    i := i + 1;
  end loop;
  return pid;
end $$;

-- Starts week N+1 from a review. Idempotent: a second call returns the existing week.
-- rows: [{exercise_id, target: {...}, reason}] — one per exercise; applied to every session.
-- Exercises missing from rows copy their current target.
create function public.start_next_week(review_id uuid, rows jsonb) returns int
language plpgsql security invoker set search_path = '' as $$
declare
  r public.week_reviews;
  prog public.programs;
  cur int;
  x record;
  t jsonb;
  s int;
begin
  select * into r from public.week_reviews where id = review_id for update;
  if r is null then raise exception 'review not found'; end if;  -- also when not the owner (RLS)
  select * into prog from public.programs where id = r.program_id for update;

  if r.status = 'accepted' then
    return r.week_no + 1;  -- already started: no-op
  end if;
  if prog.status <> 'active' then raise exception 'program is not active'; end if;

  select max(week_no) into cur from public.week_items where program_id = r.program_id;
  if r.week_no <> cur then raise exception 'review is for week %, current week is %', r.week_no, cur; end if;
  if cur >= prog.weeks then raise exception 'last week of the block: use finish_block'; end if;

  for x in
    select e.id, e.sessions_per_week, w.*
    from public.exercises e
    join public.week_items w on w.exercise_id = e.id and w.week_no = cur and w.session_no = 1
    where e.program_id = r.program_id
  loop
    select el into t from jsonb_array_elements(coalesce(rows, '[]')) el
      where (el->>'exercise_id')::uuid = x.exercise_id limit 1;
    for s in 1 .. x.sessions_per_week loop
      if t is null then
        insert into public.week_items (exercise_id, program_id, type, week_no, session_no, target_sets,
          target_reps, target_seconds, target_added_kg, target_edge_mm, target_minutes, target_on_s,
          target_off_s, target_reps_per_set, reason)
        values (x.exercise_id, r.program_id, '', cur + 1, s, x.target_sets, x.target_reps, x.target_seconds,
          x.target_added_kg, x.target_edge_mm, x.target_minutes, x.target_on_s, x.target_off_s,
          x.target_reps_per_set, 'same as last week');
      else
        insert into public.week_items (exercise_id, program_id, type, week_no, session_no, target_sets,
          target_reps, target_seconds, target_added_kg, target_edge_mm, target_minutes, target_on_s,
          target_off_s, target_reps_per_set, reason)
        values (x.exercise_id, r.program_id, '', cur + 1, s,
          (t->'target'->>'sets')::int, (t->'target'->>'reps')::int, (t->'target'->>'seconds')::int,
          (t->'target'->>'added_kg')::numeric, (t->'target'->>'edge_mm')::numeric,
          (t->'target'->>'minutes')::int, (t->'target'->>'on_s')::int, (t->'target'->>'off_s')::int,
          (t->'target'->>'reps_per_set')::int, t->>'reason');
      end if;
    end loop;
  end loop;

  update public.week_reviews
    set status = 'accepted', accepted_at = now(), edited = rows, version = version + 1
    where id = review_id;
  return cur + 1;
end $$;

-- Ends the block: program completed, plan block done, review accepted. Idempotent.
create function public.finish_block(program uuid) returns void
language plpgsql security invoker set search_path = '' as $$
declare prog public.programs;
begin
  select * into prog from public.programs where id = program for update;
  if prog is null then raise exception 'program not found'; end if;
  if prog.status = 'completed' then return; end if;
  update public.programs set status = 'completed', completed_at = now() where id = program;
  if prog.plan_block_id is not null then
    update public.plan_blocks set status = 'done' where id = prog.plan_block_id;
  end if;
  update public.week_reviews set status = 'accepted', accepted_at = now(), version = version + 1
    where program_id = program and status = 'draft';
end $$;

revoke execute on function public.create_program(jsonb) from public, anon;
revoke execute on function public.start_next_week(uuid, jsonb) from public, anon;
revoke execute on function public.finish_block(uuid) from public, anon;
grant execute on function public.create_program(jsonb) to authenticated;
grant execute on function public.start_next_week(uuid, jsonb) to authenticated;
grant execute on function public.finish_block(uuid) to authenticated;

-- ================================================================ auth hook (D13)
create function public.before_user_created_hook(event jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.allowed_emails
             where email = lower(event->'user'->>'email')) then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error', jsonb_build_object(
    'http_code', 403, 'message', 'This app is invite-only. Ask the owner to add your email.'));
end $$;
revoke execute on function public.before_user_created_hook(jsonb) from public, anon, authenticated;
grant execute on function public.before_user_created_hook(jsonb) to supabase_auth_admin;

-- Helper functions are callable by signed-in users only (used inside policies).
revoke execute on function public.program_owner(uuid), public.owns_program(uuid),
  public.owns_week_item(uuid), public.can_view(uuid) from public, anon;
grant execute on function public.program_owner(uuid), public.owns_program(uuid),
  public.owns_week_item(uuid), public.can_view(uuid) to authenticated;
