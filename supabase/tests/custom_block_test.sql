-- pgTAP: custom blocks. Their name, who sees it, and the order of the phases ignoring them.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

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
create function pg_temp.finish() returns void language sql as $$
  update public.programs set status = 'completed', completed_at = now() where status = 'active' $$;
create function pg_temp.block(theme text, name text default null) returns uuid language sql as $$
  select public.create_program(jsonb_build_object('theme', theme, 'name', name, 'weeks', 2, 'exercises',
    '[{"name":"Pull-ups","movement_key":"pull-ups","type":"REPS","target":{"sets":3,"reps":5}}]'::jsonb)) $$;

select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
insert into public.cycles (name, goal, climbing) values ('A', 'g', 'both');

-- power, then custom, then power again is fine; strength is going back.
select lives_ok($$ select pg_temp.block('power') $$, 'a power block');
select pg_temp.finish();
select lives_ok($$ select pg_temp.block('custom', '  Trip to Spain  ') $$, 'a custom block after power');
select results_eq($$ select name from public.programs where theme = 'custom' $$, $$ values ('Trip to Spain') $$, 'its name, trimmed');
select pg_temp.finish();
select throws_ok($$ select pg_temp.block('strength') $$, 'P0001', 'This training program is already past that phase.', 'a custom block doesn''t open earlier phases');
select lives_ok($$ select pg_temp.block('power') $$, 'the same phase again after a custom block');
select pg_temp.finish();
select lives_ok($$ select pg_temp.block('custom') $$, 'a custom block without a name');
select results_eq($$ select count(*)::int from public.programs where theme = 'custom' and name is null $$, $$ values (1) $$, 'no name: "Custom" in the app');
select throws_ok($$ update public.programs set name = repeat('x', 41) where theme = 'custom' $$, '23514', null, 'a name of 40 letters at most');
select throws_ok($$ update public.programs set name = 'Mine' where theme = 'power' and status = 'completed' $$, '23514', null, 'only custom blocks have a name');

-- A friend sees the name; someone else sees nothing.
reset role;
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
select results_eq($$ select name from public.programs where name is not null $$, $$ values ('Trip to Spain') $$, 'a friend sees the name');
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select is_empty($$ select 1 from public.programs $$, 'someone else sees no block');

select * from finish();
rollback;
