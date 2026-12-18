-- A custom block (theme 'custom'): it starts empty, the person adds every exercise, and it has a name
-- of its own (null: "Custom"). It can come at any point of a training program: the order of the phases
-- (never back) ignores it, since array_position() of 'custom' in the phases is null.
-- The old app shows blocks it doesn't know as they are; it can't create one.

alter table public.programs drop constraint programs_theme_check;
alter table public.programs add constraint programs_theme_check
  check (theme in ('general', 'strength', 'power', 'power_endurance', 'performance', 'custom'));

-- Only custom blocks have a name. Seen by whoever can see the block (programs_read, can_view()).
alter table public.programs add column name text
  check (name is null or (theme = 'custom' and length(btrim(name)) between 1 and 40));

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
