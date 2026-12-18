-- Exercises done one arm or leg at a time, with their own numbers for left and right
-- (docs/decisions/2026-12-18-left-and-right.md).
--
-- Only adds columns and loosens checks: no existing row changes, and the old app keeps working (it doesn't show sides).
-- Same tables, so the same row-level security, and their rights already cover new columns.

-- ---------------------------------------------------------------- what is tracked
alter table public.exercise_library drop constraint exercise_library_tracks_check;
alter table public.exercise_library add constraint exercise_library_tracks_check
  check (tracks <@ array['sets', 'reps', 'edge', 'time', 'weight', 'distance', 'sides']);

-- each_side: the numbers are for each side. Kept with every plan and log, so marking an exercise later doesn't change what
-- older logs say.
alter table public.exercises add column base_each_side boolean not null default false;
alter table public.week_items add column target_each_side boolean not null default false;
alter table public.logs add column actual_each_side boolean not null default false;

-- ---------------------------------------------------------------- left and right apart
-- Only when they differ, or one was left out: [{"side": "left", "reps": 5}, {"side": "right", "reps": 4}].
create or replace function public.valid_sets(list jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare s jsonb; k text; v jsonb; n int; l int; r int;
begin
  if list is null then return true; end if;
  if jsonb_typeof(list) <> 'array' then return false; end if;
  -- Every set says its side, or none does. At most 20 sets, or 20 on each side.
  n := jsonb_array_length(list);
  select count(*) filter (where e->>'side' = 'left'), count(*) filter (where e->>'side' = 'right') into l, r from jsonb_array_elements(list) e;
  if n < 1 or (l + r = 0 and n > 20) or (l + r > 0 and (l + r <> n or l > 20 or r > 20)) then return false; end if;
  for s in select * from jsonb_array_elements(list) loop
    if jsonb_typeof(s) <> 'object' then return false; end if;
    if s ? 'side' and s->'side' not in ('"left"', '"right"') then return false; end if;
    for k, v in select * from jsonb_each(s) loop
      if k = 'side' then continue; end if;
      if k not in ('reps', 'seconds', 'minutes', 'on_s', 'reps_per_set', 'distance_m', 'added_kg', 'edge_mm') then return false; end if;
      if jsonb_typeof(v) = 'null' then continue; end if;
      if jsonb_typeof(v) <> 'number' then return false; end if;
      if v::numeric not between (case when k = 'added_kg' then -500 else 0 end) and 1000000 then return false; end if;
    end loop;
  end loop;
  return true;
end $$;

-- ---------------------------------------------------------------- blocks, weeks and the feed carry it
create or replace function public.create_program(p jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  pid uuid;
  cid uuid;
  phases text[] := array['general', 'strength', 'power', 'power_endurance', 'performance'];
  e jsonb;
  eid uuid;
  i int := 0;
  s int;
  t jsonb;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select id into cid from public.cycles where user_id = auth.uid() and status = 'active' for update;
  if cid is null then raise exception 'Create a training program first.'; end if;
  if exists (select 1 from public.programs b where b.cycle_id = cid
             and array_position(phases, b.theme) > array_position(phases, p->>'theme')) then
    raise exception 'This training program is already past that phase.';
  end if;

  insert into public.programs (cycle_id, theme, name, weeks, start_date, plan_block_id)
  values (cid, p->>'theme', case when p->>'theme' = 'custom' then nullif(btrim(p->>'name'), '') end, (p->>'weeks')::int,
          coalesce((p->>'start_date')::date, current_date), (p->>'plan_block_id')::uuid)
  returning id into pid;

  if p ? 'plan_block_id' and p->>'plan_block_id' is not null then
    update public.plan_blocks set status = 'active' where id = (p->>'plan_block_id')::uuid;
  end if;

  for e in select * from jsonb_array_elements(coalesce(p->'exercises', '[]')) loop
    t := coalesce(e->'target', '{}');
    insert into public.exercises (program_id, name, movement_key, type, discipline, grip, coach_enabled,
      sessions_per_week, sort_order, base_sets, base_reps, base_seconds, base_added_kg, base_edge_mm, base_minutes, base_on_s, base_off_s, base_reps_per_set, base_distance_m, base_rest_s, base_max, base_by_set, base_each_side)
    values (pid, e->>'name', e->>'movement_key', e->>'type', e->>'discipline', e->>'grip',
      coalesce((e->>'coach_enabled')::boolean, true), coalesce((e->>'sessions_per_week')::int, 1), i,
        (t->>'sets')::int, (t->>'reps')::int, (t->>'seconds')::int, (t->>'added_kg')::numeric,
        (t->>'edge_mm')::numeric, (t->>'minutes')::int, (t->>'on_s')::int, (t->>'off_s')::int,
        (t->>'reps_per_set')::int, (t->>'distance_m')::int, (t->>'rest_s')::int, coalesce((t->>'max')::boolean, false),
        nullif(t->'by_set', 'null'), coalesce((t->>'each_side')::boolean, false))
    returning id into eid;
    for s in 1 .. coalesce((e->>'sessions_per_week')::int, 1) loop
      insert into public.week_items (exercise_id, program_id, type, week_no, session_no,
        target_sets, target_reps, target_seconds, target_added_kg, target_edge_mm, target_minutes, target_on_s, target_off_s, target_reps_per_set, target_distance_m, target_rest_s, target_max, target_by_set, target_each_side, reason)
      values (eid, pid, '', 1, s,
        (t->>'sets')::int, (t->>'reps')::int, (t->>'seconds')::int, (t->>'added_kg')::numeric,
        (t->>'edge_mm')::numeric, (t->>'minutes')::int, (t->>'on_s')::int, (t->>'off_s')::int,
        (t->>'reps_per_set')::int, (t->>'distance_m')::int, (t->>'rest_s')::int, coalesce((t->>'max')::boolean, false),
        nullif(t->'by_set', 'null'), coalesce((t->>'each_side')::boolean, false), 'starting target');
    end loop;
    i := i + 1;
  end loop;
  return pid;
end $$;

create or replace function public.start_next_week(review_id uuid, rows jsonb) returns int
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
        insert into public.week_items (exercise_id, program_id, type, week_no, session_no,
          target_sets, target_reps, target_seconds, target_added_kg, target_edge_mm, target_minutes, target_on_s, target_off_s, target_reps_per_set, target_distance_m, target_rest_s, target_max, target_by_set, target_each_side, reason)
        values (x.exercise_id, r.program_id, '', cur + 1, s,
          x.target_sets, x.target_reps, x.target_seconds, x.target_added_kg, x.target_edge_mm, x.target_minutes, x.target_on_s, x.target_off_s, x.target_reps_per_set, x.target_distance_m, x.target_rest_s, x.target_max, x.target_by_set, x.target_each_side, 'same as last week');
      else
        insert into public.week_items (exercise_id, program_id, type, week_no, session_no,
          target_sets, target_reps, target_seconds, target_added_kg, target_edge_mm, target_minutes, target_on_s, target_off_s, target_reps_per_set, target_distance_m, target_rest_s, target_max, target_by_set, target_each_side, reason)
        values (x.exercise_id, r.program_id, '', cur + 1, s,
        ((t->'target')->>'sets')::int, ((t->'target')->>'reps')::int, ((t->'target')->>'seconds')::int, ((t->'target')->>'added_kg')::numeric,
        ((t->'target')->>'edge_mm')::numeric, ((t->'target')->>'minutes')::int, ((t->'target')->>'on_s')::int, ((t->'target')->>'off_s')::int,
        ((t->'target')->>'reps_per_set')::int, ((t->'target')->>'distance_m')::int, ((t->'target')->>'rest_s')::int, coalesce(((t->'target')->>'max')::boolean, false),
        nullif((t->'target')->'by_set', 'null'), coalesce(((t->'target')->>'each_side')::boolean, false), t->>'reason');
      end if;
    end loop;
  end loop;

  update public.week_reviews
    set status = 'accepted', accepted_at = now(), edited = rows, version = version + 1
    where id = review_id;
  return cur + 1;
end $$;

create or replace view public.feed with (security_invoker = true) as
  with circle as (
    select case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end as id
      from public.friendships f where f.accepted and auth.uid() in (f.requester_id, f.addressee_id)
    union select auth.uid()
  )
  select 'log'::text as kind, l.id, l.user_id, pr.display_name, l.logged_at as at,
         e.name as title, w.type, l.rpe, l.note,
         l.actual_sets, l.actual_reps, l.actual_seconds, l.actual_added_kg, l.actual_edge_mm,
         l.actual_minutes, l.actual_on_s, l.actual_off_s, l.actual_reps_per_set,
         w.target_sets, w.target_reps, w.target_seconds, w.target_added_kg, w.target_edge_mm,
         w.target_minutes, w.target_on_s, w.target_off_s, w.target_reps_per_set,
         null::text as grade, null::text as style, e.discipline,
         e.movement_key, lib.icon, lib.color, l.week_item_id, e.grip, lib.focus,
         l.actual_distance_m, l.actual_by_set, w.target_distance_m, w.target_max, w.target_by_set,
         l.actual_each_side, w.target_each_side
    from public.logs l
    join public.week_items w on w.id = l.week_item_id
    join public.exercises e on e.id = l.exercise_id
    join public.profiles pr on pr.id = l.user_id
    left join public.exercise_library lib on lib.id = e.library_id
   where l.done and l.user_id in (select id from circle)
  union all
  select 'achievement', a.id, a.user_id, pr.display_name, a.created_at,
         a.name, null, null, a.note,
         null, null, null, null, null, null, null, null, null,
         null, null, null, null, null, null, null, null, null,
         a.grade, a.style, a.discipline,
         null, null, null, null, null, null,
         null, null, null, null, null,
         null, null
    from public.achievements a
    join public.profiles pr on pr.id = a.user_id
   where a.user_id in (select id from circle);
