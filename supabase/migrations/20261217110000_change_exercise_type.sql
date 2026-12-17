-- Correcting the type of an exercise I made (sets and reps, time, hang, climbing session), its grip
-- or its discipline. Only adds a function and a trigger: the old app doesn't use them and keeps working.
--
-- My entry and every block of mine that uses it change together. What was logged is never rewritten:
-- a week item keeps the type it was logged with (week_items.type), so "3×5" stays "3×5". Only this
-- week's sessions that aren't done switch to the new type, with `start` as their target.
-- start: {sets, reps, seconds, added_kg, edge_mm, minutes, on_s, off_s, reps_per_set}, only used when
-- the type itself changes. Safe to send twice.
create function public.change_exercise_type(entry uuid, new_type text, new_discipline text, new_grip text, start jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  -- The entry first: the blocks link to it by type and grip (exercises_link_library).
  update public.exercise_library set type = new_type, discipline = new_discipline, grip = new_grip
   where id = entry and user_id = auth.uid();
  if not found then raise exception 'exercise not found'; end if;

  update public.exercises e set type = new_type, discipline = new_discipline, grip = new_grip,
    base_sets = (start->>'sets')::int, base_reps = (start->>'reps')::int, base_seconds = (start->>'seconds')::int,
    base_added_kg = (start->>'added_kg')::numeric, base_edge_mm = (start->>'edge_mm')::numeric,
    base_minutes = (start->>'minutes')::int, base_on_s = (start->>'on_s')::int, base_off_s = (start->>'off_s')::int,
    base_reps_per_set = (start->>'reps_per_set')::int
   where e.library_id = entry and e.type <> new_type and public.owns_program(e.program_id);
  update public.exercises e set discipline = new_discipline, grip = new_grip
   where e.library_id = entry and (e.discipline is distinct from new_discipline or e.grip is distinct from new_grip)
     and public.owns_program(e.program_id);

  update public.week_items w set type = e.type, target_sets = e.base_sets, target_reps = e.base_reps,
    target_seconds = e.base_seconds, target_added_kg = e.base_added_kg, target_edge_mm = e.base_edge_mm,
    target_minutes = e.base_minutes, target_on_s = e.base_on_s, target_off_s = e.base_off_s,
    target_reps_per_set = e.base_reps_per_set, reason = 'starting target'
    from public.exercises e join public.programs p on p.id = e.program_id
   where w.exercise_id = e.id and e.library_id = entry and w.type <> e.type
     and p.user_id = auth.uid() and p.status = 'active'
     and w.week_no = (select max(x.week_no) from public.week_items x where x.program_id = p.id)
     and not exists (select 1 from public.logs l where l.week_item_id = w.id and l.done);
end $$;
revoke execute on function public.change_exercise_type(uuid, text, text, text, jsonb) from public, anon;
grant execute on function public.change_exercise_type(uuid, text, text, text, jsonb) to authenticated;

-- Clearing a log made with the old type: the session can then be logged again with the right one.
create function public.logs_cleared() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.week_items w set type = e.type, target_sets = e.base_sets, target_reps = e.base_reps,
    target_seconds = e.base_seconds, target_added_kg = e.base_added_kg, target_edge_mm = e.base_edge_mm,
    target_minutes = e.base_minutes, target_on_s = e.base_on_s, target_off_s = e.base_off_s,
    target_reps_per_set = e.base_reps_per_set, reason = 'starting target'
    from public.exercises e
   where w.id = old.week_item_id and e.id = w.exercise_id and w.type <> e.type;
  return null;
end $$;
revoke execute on function public.logs_cleared() from public, anon, authenticated;
create trigger logs_cleared after delete on public.logs for each row execute function public.logs_cleared();
