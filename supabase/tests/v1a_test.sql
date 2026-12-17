-- pgTAP tests for the v1a schema: RLS, constraints, atomic transitions, invite-only hook.
begin;
create extension if not exists pgtap with schema extensions;
select plan(53);

-- Two users (as postgres). The trigger creates their profiles.
-- Ignore whatever is already in the local database (rolled back at the end).
update public.profiles set visibility = 'private';
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'bob@example.com');

select is((select count(*)::int from public.profiles where id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')), 2, 'profiles created on sign-up');
select is((select visibility from public.profiles limit 1), 'private', 'profiles are private by default');

-- ---- grants (hosted projects grant nothing by default)
select ok(has_table_privilege('authenticated', 'public.logs', 'insert'), 'signed-in users can write logs (RLS decides rows)');
select ok(not has_table_privilege('anon', 'public.programs', 'select'), 'anonymous users get no table access');
select ok(not has_table_privilege('authenticated', 'public.allowed_emails', 'select'), 'clients cannot read the allowlist table');

-- ---- invite-only hook (D13)
insert into public.allowed_emails (email) values ('alice@example.com');
select is(public.before_user_created_hook('{"user":{"email":"Alice@Example.com"}}'), '{}'::jsonb,
  'allow-listed email (any case) may sign up');
select is((public.before_user_created_hook('{"user":{"email":"stranger@example.com"}}')->'error'->>'http_code'), '403',
  'other emails are rejected');

-- ---- act as alice
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select throws_ok($$ select public.before_user_created_hook('{}') $$, '42501', null,
  'clients cannot call the auth hook');
select throws_ok($$ select count(*) from public.allowed_emails $$, '42501', null, 'clients cannot read the allowlist');

select throws_ok($$ select public.create_program('{"theme":"strength","weeks":4}') $$,
  'P0001', 'Create a training program first.', 'a block needs a training program');
select throws_ok($$ insert into public.cycles (name, goal, climbing) values ('x', '  ', 'both') $$,
  '23514', null, 'a training program needs a goal');
insert into public.cycles (name, goal, climbing) values ('Winter', 'Send my 7C project', 'bouldering');
select throws_ok($$ insert into public.cycles (name, goal, climbing) values ('x', 'y', 'both') $$,
  '23505', null, 'only one active training program per user');
select lives_ok($$
  select public.create_program('{
    "theme":"strength","weeks":5,"start_date":"2026-12-07",
    "exercises":[
      {"name":"Max hangs","movement_key":"max-hang","type":"HANG","grip":"half_crimp","sessions_per_week":2,
       "target":{"sets":5,"seconds":10,"added_kg":10,"edge_mm":20}},
      {"name":"Weighted pull-ups","movement_key":"weighted-pullup","type":"REPS","target":{"sets":3,"reps":3,"added_kg":18}},
      {"name":"Bouldering","movement_key":"bouldering","type":"SESSION","discipline":"bouldering","target":{}}
    ]}')
$$, 'create_program creates program, exercises and week 1');

select is((select count(*)::int from public.week_items where week_no = 1), 4,
  'week 1 has one item per session (2 hang sessions + pull-ups + bouldering)');
select is((select type from public.week_items where target_edge_mm = 20 limit 1), 'HANG',
  'week_items.type is copied from the exercise');

select throws_ok($$ select public.create_program('{"theme":"general","weeks":4}') $$,
  'P0001', 'This training program is already past that phase.', 'no general fitness after strength');
select throws_ok($$ select public.create_program('{"theme":"strength","weeks":4}') $$,
  '23505', null, 'a second strength block only once this one ended');
select throws_ok($$ select public.create_program('{"theme":"power","weeks":40}') $$,
  '23514', null, 'a block has at most 12 weeks');
select is((select count(*)::int from public.programs), 1, 'failed create_program leaves nothing behind');
select throws_ok($$ select public.create_program('{"theme":"power","weeks":4}') $$,
  '23505', null, 'only one active program per user');

-- ---- themes
select lives_ok($$ update public.programs set theme = 'performance' $$, 'performance is a valid theme');
select throws_ok($$ update public.programs set theme = 'endurance' $$, '23514', null, 'old endurance theme is gone (renamed to power_endurance)');
update public.programs set theme = 'strength';

-- ---- constraints (D7, D11)
select throws_ok($$ update public.week_items set target_added_kg = -600 where type = 'HANG' $$,
  '23514', null, 'an absurd weight is rejected (below 0 is weight taken off)');
select throws_ok($$ update public.week_items set target_edge_mm = 0 where type = 'HANG' $$,
  '23514', null, 'an edge has a size');
update public.week_items set type = 'TIMED' where type = 'HANG';
select is((select count(*)::int from public.week_items where type = 'TIMED'), 0,
  'type cannot drift from the exercise (trigger re-copies it)');
select set_config('test.alice_item', (select id::text from public.week_items limit 1), true);

-- ---- logs
select lives_ok($$
  insert into public.logs (week_item_id, rpe, done)
  select id, 7, true from public.week_items where type = 'REPS' and week_no = 1
$$, 'one-tap log');
select is((select exercise_id from public.logs limit 1),
  (select id from public.exercises where movement_key = 'weighted-pullup'), 'logs.exercise_id is copied');
select throws_ok($$
  insert into public.logs (week_item_id, rpe) select id, 11 from public.week_items where type = 'SESSION'
$$, '23514', null, 'RPE above 10 is rejected');
-- The RPE is optional since 20261217100000: the app asks for it only when it suggests next week's target.
select lives_ok($$
  insert into public.logs (week_item_id, done, rpe) select id, true, null from public.week_items where type = 'SESSION'
$$, 'a done log can leave out the RPE');
delete from public.logs where rpe is null;
select lives_ok($$
  insert into public.logs (week_item_id, rpe) select id, 8 from public.week_items where type = 'REPS'
  on conflict (week_item_id) do update set rpe = excluded.rpe
$$, 'resending a log (outbox upsert) is safe');
select is((select count(*)::int from public.logs), 1, 'resent log is still one row');

-- ---- start_next_week (D2)
select throws_ok($$ update public.week_items set day = 8 $$, '23514', null, 'a day is 1 to 7');
select lives_ok($$ update public.week_items set day = 3 where type = 'REPS' $$, 'a session can be planned for a day');
insert into public.week_reviews (program_id, week_no) select id, 1 from public.programs;
select is(public.start_next_week((select id from public.week_reviews),
  (select jsonb_build_array(jsonb_build_object('exercise_id', id, 'reason', 'RPE 7: +1 kg',
     'target', '{"sets":3,"reps":3,"added_kg":19}'::jsonb)) from public.exercises where movement_key = 'weighted-pullup')),
  2, 'start_next_week returns the new week');
select is((select count(*)::int from public.week_items where week_no = 2), 4, 'week 2 has every session');
select is((select string_agg(type || coalesce(day::text, '-'), ',' order by type, day) from public.week_items where week_no = 2 and type <> 'HANG'), 'REPS3,SESSION-',
  'the next week keeps the day plan');
select is((select target_added_kg from public.week_items where week_no = 2 and type = 'REPS'), 19.0,
  'edited target is used');
select is(public.start_next_week((select id from public.week_reviews), null), 2,
  'second call is a no-op returning the same week');
select is((select count(*)::int from public.week_items where week_no = 2), 4, 'double tap creates no duplicates');

-- rollback: a bad row aborts the whole step
insert into public.week_reviews (program_id, week_no) select id, 2 from public.programs;
select throws_ok($$ select public.start_next_week((select id from public.week_reviews where week_no = 2),
  (select jsonb_build_array(jsonb_build_object('exercise_id', id, 'target', '{"sets":3,"reps":3,"added_kg":-600}'::jsonb))
   from public.exercises where movement_key = 'weighted-pullup')) $$,
  '23514', null, 'invalid target aborts start_next_week');
select is((select count(*)::int from public.week_items where week_no = 3), 0, 'nothing from the failed step remains');
select is((select status from public.week_reviews where week_no = 2), 'draft', 'review stays a draft after failure');

select set_config('test.alice_program', (select id::text from public.programs), true);

-- ---- act as bob: cannot see or touch alice's data
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select is((select count(*)::int from public.programs) + (select count(*)::int from public.week_items)
  + (select count(*)::int from public.logs) + (select count(*)::int from public.week_reviews), 0,
  'other users see none of alice''s programs, items, logs or reviews');
select throws_ok($$
  insert into public.logs (week_item_id, rpe, user_id)
  values (current_setting('test.alice_item')::uuid, 5, '22222222-2222-2222-2222-222222222222')
$$, '42501', null, 'bob cannot log on alice''s week items');
select throws_ok($$ select public.start_next_week('00000000-0000-0000-0000-000000000000', null) $$,
  'P0001', 'review not found', 'bob cannot start weeks on reviews he cannot see');

select throws_ok($$ select public.start_deload(current_setting('test.alice_program')::uuid, '[]') $$,
  'P0001', 'program not found', 'bob cannot start alice''s deload week');

-- ---- deload week
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select throws_ok($$ select public.start_deload((select id from public.programs), '[]') $$, 'P0001', 'a deload week needs exercises', 'an empty deload is refused');
select is(public.start_deload((select id from public.programs), '[{"name":"No pressure climbing","movement_key":"no-pressure-climbing","type":"SESSION","discipline":"bouldering","sessions_per_week":2,"target":{}},
  {"name":"Mobility","movement_key":"stretching","type":"TIMED","sessions_per_week":3,"target":{"minutes":15}}]'), 3, 'ending early in week 2 starts the deload week');
select is((select weeks from public.programs), 2, 'the block had two training weeks');
select is((select count(*)::int from public.week_items where week_no = 3), 5, 'the deload week has its own sessions only');
select is((select status from public.week_reviews where week_no = 2), 'accepted', 'the last review is closed');
select is(public.start_deload((select id from public.programs), '[{"name":"x","movement_key":"x","type":"TIMED","sessions_per_week":1,"target":{"minutes":1}}]'), 3, 'a double tap changes nothing');
select public.finish_block((select id from public.programs));
select throws_ok($$ select public.start_deload((select id from public.programs), '[]') $$, 'P0001', 'program is not active', 'a finished block has no new deload');

select * from finish();
rollback;
