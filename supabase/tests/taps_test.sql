-- pgTAP: taps on chosen buttons and screens opened (decision 2026-12-18-count-taps.md).
-- A signed-in person adds only their own taps, with a name from the list; nobody reads, changes or deletes taps
-- through the app; they're in the person's download and go with the account.
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'bob@example.com');

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

-- The rights are written out (the live project gives new tables none by default).
select ok(has_column_privilege('authenticated', 'public.taps', 'name', 'INSERT'), 'the app may add a tap''s name');
select ok(not has_table_privilege('authenticated', 'public.taps', 'SELECT') and not has_column_privilege('authenticated', 'public.taps', 'user_id', 'INSERT'),
  'and nothing else');

select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select lives_ok($$ insert into public.taps (name) values ('support') $$, 'a tap is saved');
select lives_ok($$ insert into public.taps (name) values ('screen:logbook') $$, 'a screen opened is saved');
select throws_ok($$ insert into public.taps (name) values ('screen:person/11111111') $$, '23514', null, 'a screen is a name, never an id');
select throws_ok($$ insert into public.taps (name) values ('anything') $$, '23514', null, 'only names on the list');
select throws_ok($$ insert into public.taps (user_id, name) values ('22222222-2222-2222-2222-222222222222', 'support') $$,
  '42501', null, 'not in someone else''s name');
select throws_ok($$ select 1 from public.taps $$, '42501', null, 'not even my own taps can be read directly');
select is(jsonb_array_length(public.my_data() -> 'taps'), 2, 'but they are in my download');
select throws_ok($$ update public.taps set name = 'undo' $$, '42501', null, 'a tap can''t be changed');
select throws_ok($$ delete from public.taps $$, '42501', null, 'or deleted');
reset role;
select is((select count(*)::int from public.taps where user_id = '11111111-1111-1111-1111-111111111111'), 2, 'they stay');

select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
select throws_ok($$ select 1 from public.taps $$, '42501', null, 'someone else sees nothing');
select is(jsonb_array_length(public.my_data() -> 'taps'), 0, 'nor in their download');
reset role;

set local role anon;
select throws_ok($$ insert into public.taps (name) values ('support') $$, '42501', null, 'not without signing in');
reset role;

select is((select count(*)::int from public.taps where user_id = '11111111-1111-1111-1111-111111111111'), 2, 'mine before I go');
delete from auth.users where id = '11111111-1111-1111-1111-111111111111';
select is((select count(*)::int from public.taps where user_id = '11111111-1111-1111-1111-111111111111'), 0, 'gone with the account');

select * from finish();
rollback;
