-- pgTAP: an exercise up to 35 times a week (5 a day), each a session of its own.
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'alice@example.com');
create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
insert into public.cycles (name, goal, climbing) values ('A', 'g', 'both');
select lives_ok($$ select public.create_program('{"theme":"general","weeks":4,"exercises":[
  {"name":"Mobility","movement_key":"stretching","type":"TIMED","sessions_per_week":35,"target":{"minutes":10}}]}') $$,
  '35 times a week is allowed');
select is((select count(*)::int from public.week_items w join public.programs p on p.id = w.program_id
  where p.user_id = '11111111-1111-1111-1111-111111111111'), 35, 'one session each');
select throws_ok($$ update public.exercises set sessions_per_week = 36 $$, '23514', null, 'not 36');
select throws_ok($$ update public.exercises set sessions_per_week = 0 $$, '23514', null, 'not 0');

select * from finish();
rollback;
