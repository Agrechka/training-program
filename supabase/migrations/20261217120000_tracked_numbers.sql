-- An exercise is what people track in it, instead of one of four types
-- (docs/decisions/2026-12-17-track-numbers-instead-of-type.md).
--
-- Only adds columns and loosens checks: no existing row changes, and the old app keeps working. `type` stays,
-- as a fixed label set when an exercise is made: with movement_key and grip it links people's history.

-- ---------------------------------------------------------------- what is tracked
-- Null: an entry from before, or a recommended exercise. The app then works it out (coach-core/src/tracks.ts).
alter table public.exercise_library
  add column tracks text[] check (tracks <@ array['sets', 'reps', 'edge', 'time', 'weight', 'distance']);

-- Climbing and the grip no longer depend on the type.
do $$ declare c record; begin
  for c in select conrelid::regclass as t, conname from pg_constraint
            where contype = 'c' and conrelid in ('public.exercises'::regclass, 'public.exercise_library'::regclass)
              and (pg_get_constraintdef(oid) like '%SESSION%discipline%' or pg_get_constraintdef(oid) like '%grip IS NULL%HANG%')
  loop execute format('alter table %s drop constraint %I', c.t, c.conname); end loop;
  -- The numbers a type needed, and no weight below 0: someone may take weight off with a pulley.
  for c in select conrelid::regclass as t, conname from pg_constraint
            where contype = 'c' and conrelid in ('public.week_items'::regclass, 'public.logs'::regclass)
              and (pg_get_constraintdef(oid) like '%CASE type%' or pg_get_constraintdef(oid) like '%added_kg >=%')
  loop execute format('alter table %s drop constraint %I', c.t, c.conname); end loop;
end $$;
-- A check that was missed would only show much later, as an exercise that can't be saved.
do $$ begin
  if exists (select 1 from pg_constraint where contype = 'c' and (
       (conrelid in ('public.exercises'::regclass, 'public.exercise_library'::regclass)
         and (pg_get_constraintdef(oid) like '%discipline IS NOT NULL%' or pg_get_constraintdef(oid) like '%grip IS NULL%'))
       or (conrelid in ('public.week_items'::regclass, 'public.logs'::regclass)
         and (pg_get_constraintdef(oid) like '%CASE%' or pg_get_constraintdef(oid) like '%added_kg >=%')))) then
    raise exception 'an old check is still there';
  end if;
end $$;

-- ---------------------------------------------------------------- sets that differ
-- A list with one object per set, for example [{"seconds": 10, "added_kg": 5, "edge_mm": 10}, ...]. In the row, so it has the
-- same privacy as the plan or the log, and an offline log is still one row that can be sent twice.
create function public.valid_sets(list jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare s jsonb; k text; v jsonb;
begin
  if list is null then return true; end if;
  if jsonb_typeof(list) <> 'array' or jsonb_array_length(list) not between 1 and 20 then return false; end if;
  for s in select * from jsonb_array_elements(list) loop
    if jsonb_typeof(s) <> 'object' then return false; end if;
    for k, v in select * from jsonb_each(s) loop
      if k not in ('reps', 'seconds', 'minutes', 'on_s', 'reps_per_set', 'distance_m', 'added_kg', 'edge_mm') then return false; end if;
      if jsonb_typeof(v) = 'null' then continue; end if;
      if jsonb_typeof(v) <> 'number' then return false; end if;
      if v::numeric not between (case when k = 'added_kg' then -500 else 0 end) and 1000000 then return false; end if;
    end loop;
  end loop;
  return true;
end $$;
revoke execute on function public.valid_sets(jsonb) from public, anon;
grant execute on function public.valid_sets(jsonb) to authenticated, service_role;

-- by_set: only when sets differ. The other columns then hold the number of sets, the lowest reps or time, and the
-- first set's weight and edge. max: as many reps, or as long, as possible. rest_s: between sets; between reps it's off_s.
alter table public.exercises
  add column base_distance_m int check (base_distance_m >= 1), add column base_rest_s int check (base_rest_s >= 0),
  add column base_max boolean not null default false, add column base_by_set jsonb check (public.valid_sets(base_by_set));
alter table public.week_items
  add column target_distance_m int check (target_distance_m >= 1), add column target_rest_s int check (target_rest_s >= 0),
  add column target_max boolean not null default false, add column target_by_set jsonb check (public.valid_sets(target_by_set)),
  add constraint week_items_added_kg check (target_added_kg >= -500);
alter table public.logs
  add column actual_distance_m int check (actual_distance_m >= 0), add column actual_by_set jsonb check (public.valid_sets(actual_by_set)),
  add constraint logs_added_kg check (actual_added_kg >= -500);

-- ---------------------------------------------------------------- correcting an exercise
-- The grip, and whether it is climbing, also change in the owner's blocks, like the name (library_rename).
create function public.library_kind() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.exercises e set discipline = new.discipline, grip = new.grip
   where e.library_id = new.id and public.program_owner(e.program_id) = new.user_id
     and (e.discipline is distinct from new.discipline or e.grip is distinct from new.grip);
  return new;
end $$;
revoke execute on function public.library_kind() from public, anon, authenticated;
create trigger library_kind after update of discipline, grip on public.exercise_library
  for each row when (old.discipline is distinct from new.discipline or old.grip is distinct from new.grip)
  execute function public.library_kind();

-- ---------------------------------------------------------------- blocks and weeks carry the new numbers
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

  insert into public.programs (cycle_id, theme, weeks, start_date, plan_block_id)
  values (cid, p->>'theme', (p->>'weeks')::int,
          coalesce((p->>'start_date')::date, current_date), (p->>'plan_block_id')::uuid)
  returning id into pid;

  if p ? 'plan_block_id' and p->>'plan_block_id' is not null then
    update public.plan_blocks set status = 'active' where id = (p->>'plan_block_id')::uuid;
  end if;

  for e in select * from jsonb_array_elements(coalesce(p->'exercises', '[]')) loop
    t := coalesce(e->'target', '{}');
    insert into public.exercises (program_id, name, movement_key, type, discipline, grip, coach_enabled,
      sessions_per_week, sort_order, base_sets, base_reps, base_seconds, base_added_kg, base_edge_mm, base_minutes, base_on_s, base_off_s, base_reps_per_set, base_distance_m, base_rest_s, base_max, base_by_set)
    values (pid, e->>'name', e->>'movement_key', e->>'type', e->>'discipline', e->>'grip',
      coalesce((e->>'coach_enabled')::boolean, true), coalesce((e->>'sessions_per_week')::int, 1), i,
        (t->>'sets')::int, (t->>'reps')::int, (t->>'seconds')::int, (t->>'added_kg')::numeric,
        (t->>'edge_mm')::numeric, (t->>'minutes')::int, (t->>'on_s')::int, (t->>'off_s')::int,
        (t->>'reps_per_set')::int, (t->>'distance_m')::int, (t->>'rest_s')::int, coalesce((t->>'max')::boolean, false),
        nullif(t->'by_set', 'null'))
    returning id into eid;
    for s in 1 .. coalesce((e->>'sessions_per_week')::int, 1) loop
      insert into public.week_items (exercise_id, program_id, type, week_no, session_no,
        target_sets, target_reps, target_seconds, target_added_kg, target_edge_mm, target_minutes, target_on_s, target_off_s, target_reps_per_set, target_distance_m, target_rest_s, target_max, target_by_set, reason)
      values (eid, pid, '', 1, s,
        (t->>'sets')::int, (t->>'reps')::int, (t->>'seconds')::int, (t->>'added_kg')::numeric,
        (t->>'edge_mm')::numeric, (t->>'minutes')::int, (t->>'on_s')::int, (t->>'off_s')::int,
        (t->>'reps_per_set')::int, (t->>'distance_m')::int, (t->>'rest_s')::int, coalesce((t->>'max')::boolean, false),
        nullif(t->'by_set', 'null'), 'starting target');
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
          target_sets, target_reps, target_seconds, target_added_kg, target_edge_mm, target_minutes, target_on_s, target_off_s, target_reps_per_set, target_distance_m, target_rest_s, target_max, target_by_set, reason)
        values (x.exercise_id, r.program_id, '', cur + 1, s,
          x.target_sets, x.target_reps, x.target_seconds, x.target_added_kg, x.target_edge_mm, x.target_minutes, x.target_on_s, x.target_off_s, x.target_reps_per_set, x.target_distance_m, x.target_rest_s, x.target_max, x.target_by_set, 'same as last week');
      else
        insert into public.week_items (exercise_id, program_id, type, week_no, session_no,
          target_sets, target_reps, target_seconds, target_added_kg, target_edge_mm, target_minutes, target_on_s, target_off_s, target_reps_per_set, target_distance_m, target_rest_s, target_max, target_by_set, reason)
        values (x.exercise_id, r.program_id, '', cur + 1, s,
        ((t->'target')->>'sets')::int, ((t->'target')->>'reps')::int, ((t->'target')->>'seconds')::int, ((t->'target')->>'added_kg')::numeric,
        ((t->'target')->>'edge_mm')::numeric, ((t->'target')->>'minutes')::int, ((t->'target')->>'on_s')::int, ((t->'target')->>'off_s')::int,
        ((t->'target')->>'reps_per_set')::int, ((t->'target')->>'distance_m')::int, ((t->'target')->>'rest_s')::int, coalesce(((t->'target')->>'max')::boolean, false),
        nullif((t->'target')->'by_set', 'null'), t->>'reason');
      end if;
    end loop;
  end loop;

  update public.week_reviews
    set status = 'accepted', accepted_at = now(), edited = rows, version = version + 1
    where id = review_id;
  return cur + 1;
end $$;

-- ---------------------------------------------------------------- friends' activity and search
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
         l.actual_distance_m, l.actual_by_set, w.target_distance_m, w.target_max, w.target_by_set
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
         null, null, null, null, null
    from public.achievements a
    join public.profiles pr on pr.id = a.user_id
   where a.user_id in (select id from circle);

drop function public.search_exercises(text, text[]);
create function public.search_exercises(q text default '', skip text[] default '{}')
returns table (id uuid, user_id uuid, owner_name text, name text, movement_key text, type text,
               discipline text, grip text, description text, image_path text,
               icon text, color text, focus text[], climbers int, mine boolean, tracks text[])
language sql stable security invoker set search_path = '' as $$
  with words as (
    select regexp_replace(w, '[^[:alnum:]]', '', 'g') as w
      from regexp_split_to_table(lower(left(coalesce(q, ''), 100)), '\s+') w
  )
  select l.id, l.user_id, coalesce(nullif(p.display_name, ''), 'Climber'), l.name, l.movement_key, l.type,
         l.discipline, l.grip, l.description, l.image_path,
         l.icon, l.color, l.focus,
         (select count(*)::int from public.exercise_library o
           where o.movement_key = l.movement_key and o.type = l.type and o.grip is not distinct from l.grip),
         exists (select 1 from public.exercise_library m
           where m.user_id = auth.uid() and m.movement_key = l.movement_key and m.type = l.type
             and m.grip is not distinct from l.grip),
         l.tracks
    from public.exercise_library l
    join public.profiles p on p.id = l.user_id
   where l.user_id <> auth.uid()
     and not (concat_ws('|', l.movement_key, l.type, coalesce(l.grip, '')) = any(skip))
     and not exists (
       select 1 from words
        where words.w <> ''
          and position(words.w in regexp_replace(
                lower(concat_ws(' ', p.display_name, l.name, l.grip, array_to_string(l.focus, ' '), l.description)), '[^[:alnum:]]', '', 'g')) = 0)
   order by (l.description is not null or l.image_path is not null) desc, l.created_at desc
   limit 50
$$;
revoke execute on function public.search_exercises(text, text[]) from public, anon;
grant execute on function public.search_exercises(text, text[]) to authenticated;
