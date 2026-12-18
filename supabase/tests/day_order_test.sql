-- pgTAP: the place of a session in its day. Who can set and see it, its limits, and the next week keeping it.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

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

select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
insert into public.cycles (name, goal, climbing) values ('A', 'g', 'both');
select public.create_program('{"theme":"strength","weeks":4,"exercises":[
  {"name":"Pull-ups","movement_key":"pull-ups","type":"REPS","target":{"sets":3,"reps":5}}]}');

select lives_ok($$ update public.week_items set day = 3, day_order = 2 $$, 'the owner places a session in a day');
select throws_ok($$ update public.week_items set day_order = -1 $$, '23514', null, 'no place below 0');
select throws_ok($$ update public.week_items set day_order = 1000 $$, '23514', null, 'no absurd place');

-- A friend sees the plan and can't change it; someone else sees nothing.
reset role;
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
select results_eq($$ select day_order from public.week_items $$, $$ values (2::smallint) $$, 'a friend sees the place');
update public.week_items set day_order = 7;
reset role;
select results_eq($$ select day_order from public.week_items w join public.programs p on p.id = w.program_id
  where p.user_id = '11111111-1111-1111-1111-111111111111' $$, $$ values (2::smallint) $$, 'a friend can''t change it');
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select is_empty($$ select 1 from public.week_items $$, 'someone else sees nothing');

-- The next week starts from this one's plan.
reset role;
insert into public.week_items (exercise_id, program_id, type, week_no, session_no)
  select exercise_id, program_id, type, 2, session_no from public.week_items where week_no = 1 and program_id in
    (select id from public.programs where user_id = '11111111-1111-1111-1111-111111111111');
select results_eq($$ select day, day_order from public.week_items w join public.programs p on p.id = w.program_id
  where p.user_id = '11111111-1111-1111-1111-111111111111' and week_no = 2 $$, $$ values (3, 2::smallint) $$, 'the next week keeps the day and the place');

-- An old app that only sets the day leaves the place alone.
select lives_ok($$ update public.week_items set day = 4 where week_no = 2 $$, 'setting only the day still works');

select * from finish();
rollback;
