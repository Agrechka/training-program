-- Every block ends with a deload week: the week after its last training week (week_no = weeks + 1).
-- programs.weeks counts training weeks only.

-- Starts it, from any training week: ending a block early also leads here. Its exercises are fixed
-- (coach-core/src/deload.ts). Idempotent.
-- exercises: [{name, movement_key, type, discipline?, sessions_per_week, target: {minutes}}]
create function public.start_deload(program uuid, exercises jsonb) returns int
language plpgsql security invoker set search_path = '' as $$
declare
  prog public.programs;
  cur int;
  e jsonb;
  eid uuid;
  i int;
begin
  select * into prog from public.programs where id = program and user_id = auth.uid() for update;
  if prog.id is null then raise exception 'program not found'; end if;
  if prog.status <> 'active' then raise exception 'program is not active'; end if;
  select max(week_no) into cur from public.week_items where program_id = program;
  if cur is null then raise exception 'program has no weeks'; end if;
  if cur > prog.weeks then return cur; end if;  -- already there
  if jsonb_array_length(exercises) = 0 then raise exception 'a deload week needs exercises'; end if;

  update public.programs set weeks = cur where id = program;
  select coalesce(max(sort_order), -1) into i from public.exercises where program_id = program;
  for e in select * from jsonb_array_elements(exercises) loop
    i := i + 1;
    insert into public.exercises (program_id, name, movement_key, type, discipline, coach_enabled, sessions_per_week, sort_order, base_minutes)
    values (program, e->>'name', e->>'movement_key', e->>'type', e->>'discipline', false,
      (e->>'sessions_per_week')::int, i, (e->'target'->>'minutes')::int)
    returning id into eid;
    insert into public.week_items (exercise_id, program_id, type, week_no, session_no, target_minutes, reason)
    select eid, program, '', cur + 1, s, (e->'target'->>'minutes')::int, 'deload'
      from generate_series(1, (e->>'sessions_per_week')::int) s;
  end loop;

  update public.week_reviews set status = 'accepted', accepted_at = now(), version = version + 1
    where program_id = program and status = 'draft';
  return cur + 1;
end $$;
revoke execute on function public.start_deload(uuid, jsonb) from public, anon;
grant execute on function public.start_deload(uuid, jsonb) to authenticated;
