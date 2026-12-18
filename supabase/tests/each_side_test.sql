-- pgTAP: left and right, and who can see and change them.
begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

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
create function pg_temp.sets(n int, side text) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object('side', side, 'reps', 1)) from generate_series(1, n) $$;

select ok(public.valid_sets('[{"side":"left","reps":5},{"side":"right","reps":4}]'), 'left and right');
select ok(public.valid_sets('[{"side":"left","reps":5}]'), 'one side only');
select ok(public.valid_sets(pg_temp.sets(20, 'left') || pg_temp.sets(20, 'right')), '20 sets on each side');
select ok(not public.valid_sets(pg_temp.sets(21, 'left')), 'not 21 on one');
select ok(not public.valid_sets('[{"side":"left","reps":5},{"reps":4}]'), 'every set says its side, or none');
select ok(not public.valid_sets('[{"side":"middle","reps":5}]'), 'only left or right');
select ok(not public.valid_sets('[{"side":null,"reps":5}]'), 'not an empty side');
select ok(not public.valid_sets((select jsonb_agg('{"reps":1}'::jsonb) from generate_series(1, 21))), 'still at most 20 without sides');

select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select lives_ok($$ insert into public.exercise_library (name, movement_key, type, tracks) values ('Rows', 'rows', 'REPS', '{sets,reps,weight,sides}') $$, 'an exercise can be done on each side');
insert into public.cycles (name, goal, climbing) values ('A', 'g', 'both');
select public.create_program('{"theme":"strength","weeks":4,"exercises":[
  {"name":"Rows","movement_key":"rows","type":"REPS","target":{"sets":3,"reps":8,"each_side":true}},
  {"name":"Presses","movement_key":"presses","type":"REPS","target":{"sets":3,"reps":8}}]}');
create function pg_temp.sided(week int) returns text language sql as $$
  select string_agg(w.target_each_side::text, ' ' order by e.sort_order) from public.week_items w join public.exercises e on e.id = w.exercise_id where w.week_no = week $$;
select is(pg_temp.sided(1), 'true false', 'a block plans it');
select is((select string_agg(base_each_side::text, ' ' order by sort_order) from public.exercises), 'true false', 'the starting numbers too');
select lives_ok($$ insert into public.logs (week_item_id, rpe, actual_sets, actual_reps, actual_each_side, actual_by_set)
  select id, 8, 1, 4, true, '[{"side":"left","reps":5},{"side":"right","reps":4}]' from public.week_items where target_each_side $$, 'left and right are logged');
insert into public.week_reviews (program_id, week_no) select id, 1 from public.programs;
select public.start_next_week((select id from public.week_reviews), (select jsonb_build_array(jsonb_build_object('exercise_id', id, 'reason', 'r',
  'target', '{"sets":3,"reps":9,"each_side":true}'::jsonb)) from public.exercises where movement_key = 'rows'));
select is(pg_temp.sided(2), 'true false', 'the next week keeps it, reviewed');
insert into public.week_reviews (program_id, week_no) select id, 2 from public.programs;
select public.start_next_week((select id from public.week_reviews where week_no = 2), '[]');
select is(pg_temp.sided(3), 'true false', 'or copied');

select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
select is((select concat_ws(' ', actual_each_side, target_each_side, actual_by_set->1->>'side') from public.activity(10)), 't t right', 'a friend sees both sides in the Feed');
update public.logs set actual_each_side = false;
update public.week_items set target_each_side = false;
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select is((select count(*)::int from public.logs) + (select count(*)::int from public.week_items) + (select count(*)::int from public.activity(10)), 0, 'someone else sees nothing of a private profile');
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select ok((select actual_each_side from public.logs) and pg_temp.sided(1) = 'true false', 'a friend can''t change them');
select ok(public.my_data()::text like '%actual_each_side%', 'my data holds it');
select ok(not has_function_privilege('anon', 'public.valid_sets(jsonb)', 'execute'), 'nobody without an account can call the check');

select * from finish();
rollback;
