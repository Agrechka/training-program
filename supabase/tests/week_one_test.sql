-- pgTAP: weeks of 7 days on a fixed rhythm (decision 2026-12-18-weeks-of-seven-days.md).
-- programs.week_one: the day week 1 of the rhythm starts, when it isn't start_date. Seen like the block, set by nobody else.
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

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
select public.create_program('{"theme":"strength","weeks":4,"start_date":"2026-12-14","exercises":[
  {"name":"Pull-ups","movement_key":"pull-ups","type":"REPS","target":{"sets":3,"reps":5}}]}');
select is((select week_one from public.programs), null::date, 'a new block follows its start date');
select lives_ok($$ update public.programs set week_one = '2026-12-16' $$, 'the owner can set it');

reset role;
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
select results_eq($$ select week_one from public.programs $$, $$ values ('2026-12-16'::date) $$, 'a friend sees it');
update public.programs set week_one = '2026-01-01';
reset role;
select results_eq($$ select week_one from public.programs where user_id = '11111111-1111-1111-1111-111111111111' $$,
  $$ values ('2026-12-16'::date) $$, 'a friend can''t change it');
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select is_empty($$ select 1 from public.programs where user_id = '11111111-1111-1111-1111-111111111111' $$, 'someone else sees nothing');

select * from finish();
rollback;
