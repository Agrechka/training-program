-- pgTAP: correcting the type of an exercise I made.
begin;
create extension if not exists pgtap with schema extensions;
select plan(21);

-- Ignore whatever is already in the local database (rolled back at the end).
update public.profiles set visibility = 'private';
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'bob@example.com');
update public.profiles set visibility = 'public' where id = '11111111-1111-1111-1111-111111111111';

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create function pg_temp.items(week int) returns text language sql as $$
  select string_agg(w.type || ':' || coalesce(w.target_reps::text, w.target_seconds || 's'), ' ' order by w.session_no)
    from public.week_items w join public.exercises e on e.id = w.exercise_id join public.programs p on p.id = w.program_id
   where p.user_id = auth.uid() and p.status = 'active' and e.movement_key = 'towel-hang' and w.week_no = week
$$;
create function pg_temp.entry() returns uuid language sql as $$
  select id from public.exercise_library where user_id = auth.uid() and movement_key = 'towel-hang' $$;
create function pg_temp.to_hang(grip text default 'half_crimp') returns void language sql as $$
  select public.change_exercise_type(pg_temp.entry(), 'HANG', null, grip, '{"sets":5,"seconds":10,"added_kg":0,"edge_mm":20}') $$;

-- Alice typed "reps" by mistake. One finished block, and a running one in its second week:
-- week 1 has a log and a session she never did; week 2 has one done, one skipped, one to do.
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
insert into public.cycles (name, goal, climbing) values ('A', 'g', 'both');
select public.create_program('{"theme":"strength","weeks":4,"exercises":[{"name":"Towel hang","movement_key":"towel-hang","type":"REPS","target":{"sets":3,"reps":5}}]}');
insert into public.logs (week_item_id, rpe, actual_reps) select id, 7, 5 from public.week_items;
select public.finish_block((select id from public.programs));
select public.create_program('{"theme":"strength","weeks":4,"exercises":[
  {"name":"Towel hang","movement_key":"towel-hang","type":"REPS","sessions_per_week":3,"target":{"sets":3,"reps":6}},
  {"name":"Rows","movement_key":"rows","type":"REPS","target":{"sets":3,"reps":8}}]}');
insert into public.week_items (exercise_id, program_id, type, week_no, session_no, target_sets, target_reps)
  select w.exercise_id, w.program_id, '', 2, w.session_no, 3, 7 from public.week_items w join public.programs p on p.id = w.program_id where p.status = 'active';
insert into public.logs (week_item_id, done, rpe, actual_reps)
  select w.id, w.session_no = 1, case when w.session_no = 1 then 8 end, case when w.session_no = 1 then 7 end
    from public.week_items w join public.programs p on p.id = w.program_id join public.exercises e on e.id = w.exercise_id
   where p.status = 'active' and e.movement_key = 'towel-hang' and w.week_no = 2 and w.session_no < 3;

select lives_ok('select pg_temp.to_hang()', 'the type of an exercise in use can be corrected');
select is((select type || ':' || grip from public.exercise_library where id = pg_temp.entry()), 'HANG:half_crimp', 'the entry changes');
select is((select count(*)::int from public.exercise_library where user_id = auth.uid()), 2, 'no second entry appears');
select is((select count(*)::int from public.exercises where library_id = pg_temp.entry() and type = 'HANG' and base_seconds = 10), 2, 'in every block of mine, still linked');
select is(pg_temp.items(2), 'REPS:7 HANG:10s HANG:10s', 'this week: done stays as logged, skipped and to do switch');
select is(pg_temp.items(1), 'REPS:6 REPS:6 REPS:6', 'past weeks stay as they were');
select is((select string_agg(type || ':' || actual_reps, ' ' order by actual_reps) from public.feed where kind = 'log' and user_id = auth.uid() and title = 'Towel hang'),
  'REPS:5 REPS:7', 'logs keep their numbers and how to read them');
select is((select count(*)::int from public.week_items w join public.exercises e on e.id = w.exercise_id where e.movement_key = 'rows' and w.type = 'REPS'), 2, 'other exercises don''t change');

-- Adjusted since, then only the grip is corrected: the numbers stay.
update public.week_items set target_seconds = 12 where type = 'HANG';
select lives_ok($$ select pg_temp.to_hang('pinch') $$, 'the grip can be corrected');
select is(pg_temp.items(2), 'REPS:7 HANG:12s HANG:12s', 'without touching the targets');
select is((select count(*)::int from public.exercises where library_id = pg_temp.entry() and grip = 'pinch'), 2, 'in every block');

-- Clearing the wrong log makes the session loggable with the right type.
delete from public.logs where actual_reps = 7;
select is(pg_temp.items(2), 'HANG:10s HANG:12s HANG:12s', 'a cleared session switches too');

-- Not allowed
select throws_ok($$ select public.change_exercise_type(pg_temp.entry(), 'JUGGLING', null, null, '{}') $$, '23514', null, 'only known types');
select throws_ok($$ select public.change_exercise_type(pg_temp.entry(), 'REPS', null, null, '{}') $$, '23514', null, 'a target the type needs');
select is((select type from public.exercise_library where id = pg_temp.entry()), 'HANG', 'and then nothing changes');
insert into public.exercise_library (name, movement_key, type) values ('Towel hang, timed', 'towel-hang', 'TIMED');
select throws_ok($$ select public.change_exercise_type((select id from public.exercise_library where user_id = auth.uid() and type = 'HANG'), 'TIMED', null, null, '{"minutes":5}') $$,
  '23505', null, 'not into one I already have');

-- Bob sees Alice's exercise (her profile is public) but can't change it.
select set_config('t.entry', (select id::text from public.exercise_library where type = 'HANG' and user_id = auth.uid()), true);
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
select is((select count(*)::int from public.exercise_library where id = current_setting('t.entry')::uuid), 1, 'Bob sees it');
select throws_ok($$ select public.change_exercise_type(current_setting('t.entry')::uuid, 'TIMED', null, null, '{"minutes":5}') $$,
  'P0001', 'exercise not found', 'but can''t change it');
select is((select type from public.exercise_library where id = current_setting('t.entry')::uuid), 'HANG', 'and it stays the same');
select ok(not has_function_privilege('anon', 'public.change_exercise_type(uuid, text, text, text, jsonb)', 'execute'), 'nobody without an account can call it');
select ok(not has_function_privilege('authenticated', 'public.logs_cleared()', 'execute'), 'the trigger function can''t be called directly');

select * from finish();
rollback;
