-- pgTAP: what an exercise tracks, sets that differ, weight below 0, and who can see and change them.
begin;
create extension if not exists pgtap with schema extensions;
select plan(38);

-- Ignore whatever is already in the local database (rolled back at the end).
update public.profiles set visibility = 'private';
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'bob@example.com'),
  ('33333333-3333-3333-3333-333333333333', 'cleo@example.com');
insert into public.friendships (requester_id, addressee_id, accepted) values
  ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', true);

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

-- ---------------------------------------------------------------- lists of sets
select ok(public.valid_sets('[{"reps":12},{"reps":10,"added_kg":-5},{"reps":null}]'), 'a list of sets');
select ok(not public.valid_sets('[]'), 'not an empty list');
select ok(not public.valid_sets('{"reps":5}'), 'not an object');
select ok(not public.valid_sets('[5]'), 'not a list of numbers');
select ok(not public.valid_sets('[{"mood":5}]'), 'only known numbers');
select ok(not public.valid_sets('[{"reps":"<b>5</b>"}]'), 'no text');
select ok(not public.valid_sets('[{"reps":-1}]'), 'no negative reps');
select ok(not public.valid_sets('[{"reps":1e30}]'), 'no absurd numbers');
select ok(not public.valid_sets((select jsonb_agg('{"reps":1}'::jsonb) from generate_series(1, 21))), 'at most 20 sets');

-- ---------------------------------------------------------------- a block with everything new
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
insert into public.exercise_library (name, movement_key, type, tracks) values ('Max pull-ups', 'max-pull-ups', 'REPS', '{sets,reps,weight}');
insert into public.cycles (name, goal, climbing) values ('A', 'g', 'both');
select lives_ok($$ select public.create_program('{"theme":"strength","weeks":4,"exercises":[
  {"name":"Max pull-ups","movement_key":"max-pull-ups","type":"REPS","target":{"sets":5,"max":true,"added_kg":-10,"rest_s":120}},
  {"name":"Hangs","movement_key":"hangs","type":"HANG","grip":"half_crimp","target":{"sets":2,"seconds":7,"added_kg":5,"edge_mm":10,"by_set":[{"seconds":10,"added_kg":5,"edge_mm":10},{"seconds":7,"added_kg":10,"edge_mm":20}]}},
  {"name":"Run","movement_key":"run","type":"TIMED","target":{"distance_m":5000}},
  {"name":"Stretch","movement_key":"stretch","type":"TIMED","target":{}},
  {"name":"Rows","movement_key":"rows","type":"REPS","target":{"sets":3,"reps":8,"by_set":null}}]}') $$, 'a block with max sets, sets that differ, distance, and nothing at all');
create function pg_temp.plan(key text, week int) returns text language sql as $$
  select concat_ws(' ', w.target_sets, w.target_max, w.target_added_kg, w.target_rest_s, w.target_distance_m, jsonb_array_length(w.target_by_set))
    from public.week_items w join public.exercises e on e.id = w.exercise_id where e.movement_key = key and w.week_no = week $$;
select is(pg_temp.plan('max-pull-ups', 1), '5 t -10.0 120', 'max sets, weight taken off and rest are planned');
select is(pg_temp.plan('hangs', 1), '2 f 5.0 2', 'a line per set');
select is(pg_temp.plan('run', 1), 'f 5000', 'a distance');
select is(pg_temp.plan('rows', 1), '3 f', 'no list when the sets are equal');
select is((select concat_ws(' ', base_max, base_added_kg, base_rest_s) from public.exercises where movement_key = 'max-pull-ups'), 't -10.0 120', 'the starting numbers too');

-- Logging
select lives_ok($$ insert into public.logs (week_item_id, rpe, actual_sets, actual_reps, actual_added_kg, actual_by_set)
  select w.id, 9, 3, 9, -10, '[{"reps":12},{"reps":10},{"reps":9}]' from public.week_items w join public.exercises e on e.id = w.exercise_id where e.movement_key = 'max-pull-ups' $$, 'each set is logged');
select throws_ok($$ update public.logs set actual_by_set = '[{"password":1}]' $$, '23514', null, 'a wrong list is refused');
select throws_ok($$ update public.week_items set target_by_set = '"x"' $$, '23514', null, 'in plans too');
select throws_ok($$ update public.exercises set base_by_set = '[]' $$, '23514', null, 'and in starting numbers');
select throws_ok($$ update public.exercise_library set tracks = '{sets,mood}' $$, '23514', null, 'only known ticks');
select throws_ok($$ update public.logs set actual_added_kg = -600 $$, '23514', null, 'no absurd weight');

-- The next week copies them, or takes the reviewed ones.
insert into public.week_reviews (program_id, week_no) select id, 1 from public.programs;
select is(public.start_next_week((select id from public.week_reviews), (select jsonb_build_array(jsonb_build_object('exercise_id', id, 'reason', 'r',
  'target', '{"sets":2,"seconds":6,"added_kg":0,"edge_mm":10,"rest_s":180,"by_set":[{"seconds":6},{"seconds":9}]}'::jsonb)) from public.exercises where movement_key = 'hangs')), 2, 'the next week starts');
select is(pg_temp.plan('max-pull-ups', 2), '5 t -10.0 120', 'the same plan as last week');
select is(pg_temp.plan('hangs', 2), '2 f 0.0 180 2', 'or the reviewed one');

-- ---------------------------------------------------------------- correcting an exercise
select lives_ok($$ update public.exercise_library set tracks = '{sets,reps,time,edge}', grip = 'open_hand' where movement_key = 'max-pull-ups' $$, 'other ticks, whatever the type');
select is((select grip from public.exercises where movement_key = 'max-pull-ups'), 'open_hand', 'the grip changes in my blocks');
select is((select count(*)::int from public.exercises e join public.exercise_library l on l.id = e.library_id where l.movement_key = 'max-pull-ups'), 1, 'still linked');
select is((select count(*)::int from public.exercise_library where movement_key = 'max-pull-ups'), 1, 'without a second entry');
update public.exercise_library set discipline = 'rope' where movement_key = 'run';
select is((select discipline from public.exercises where movement_key = 'run'), 'rope', 'climbing too');

-- ---------------------------------------------------------------- who sees and changes them
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
select is((select actual_by_set->0->>'reps' from public.activity(10) where title = 'Max pull-ups'), '12', 'a friend sees each set in the activity');
select is((select count(*)::int from public.week_items where target_by_set is not null), 2, 'and in my week');
update public.logs set actual_by_set = null;
update public.week_items set target_by_set = null;
update public.exercise_library set tracks = null, grip = null;
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select ok((select actual_by_set is not null from public.logs) and (select count(*) = 2 from public.week_items where target_by_set is not null)
  and (select grip = 'open_hand' from public.exercise_library where movement_key = 'max-pull-ups'), 'but can''t change them');
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select is((select count(*)::int from public.logs) + (select count(*)::int from public.week_items) + (select count(*)::int from public.activity(10))
  + (select count(*)::int from public.search_exercises('max pull-ups')), 0, 'someone else sees nothing of a private profile');
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
select is((select tracks from public.search_exercises('max pull-ups')), '{sets,reps,time,edge}', 'search brings the ticks, to copy them');
select ok(public.my_data()::text not like '%max-pull-ups%', 'my data doesn''t hold a friend''s');
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select ok(public.my_data()::text like '%actual_by_set%', 'my data holds each set');
select ok(not has_function_privilege('anon', 'public.search_exercises(text, text[])', 'execute') and not has_function_privilege('anon', 'public.valid_sets(jsonb)', 'execute'), 'nobody without an account can call them');
select ok(not has_function_privilege('authenticated', 'public.library_kind()', 'execute'), 'the trigger function can''t be called directly');

select * from finish();
rollback;
