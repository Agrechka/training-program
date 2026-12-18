-- pgTAP: the owner's Numbers (decision 2026-12-18-owner-numbers.md). Only the founder gets them; totals only;
-- the founder and the accounts in not_counted are left out; nobody reads or writes not_counted through the app.
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'bob@example.com'),
  ('33333333-3333-3333-3333-333333333333', 'owner@example.com'),
  ('44444444-4444-4444-4444-444444444444', 'owner-two@example.com');
delete from public.founder;
insert into public.founder values ('33333333-3333-3333-3333-333333333333');
insert into public.not_counted values ('44444444-4444-4444-4444-444444444444');
insert into public.allowed_emails (email) values ('alice@example.com'), ('owner@example.com'), ('owner-two@example.com'), ('carl@example.com')
  on conflict do nothing;

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

-- Taps: two from Alice, one each from the owner's accounts (on top of any already in the local database).
select set_config('test.taps', (select count(*) from public.taps where name = 'support')::text, true);
select set_config('test.tappers', (select count(distinct user_id) from public.taps where name = 'support')::text, true);
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
insert into public.taps (name) values ('support'), ('support');
select throws_ok($$ select public.owner_numbers() $$, '42501', null, 'someone else doesn''t get the numbers');
select throws_ok($$ select * from public.not_counted $$, '42501', null, 'nor the accounts left out');
select throws_ok($$ insert into public.not_counted values ('11111111-1111-1111-1111-111111111111') $$, '42501', null, 'nor add one');
reset role;
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
insert into public.taps (name) values ('support');
reset role;
select pg_temp.as_user('44444444-4444-4444-4444-444444444444');
insert into public.taps (name) values ('support');
reset role;

select set_config('test.users', (select count(*) from auth.users)::text, true);
select set_config('test.invites', (select count(*) from public.allowed_emails)::text, true);
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select set_config('test.n', public.owner_numbers('Europe/Paris', 7)::text, true);
select is((current_setting('test.n')::jsonb ->> 'left_out')::int, 2, 'the owner''s two accounts are left out');
select is((current_setting('test.n')::jsonb -> 'totals' ->> 'signed_up')::int,
  current_setting('test.users')::int - 2, 'every account but hers is counted');
select is((current_setting('test.n')::jsonb -> 'totals' ->> 'invited')::int, current_setting('test.invites')::int - 2, 'her invitations are left out');
select is((select (t ->> 'taps')::int from jsonb_array_elements(current_setting('test.n')::jsonb -> 'taps') t where t ->> 'name' = 'support'),
  current_setting('test.taps')::int + 2, 'her taps are left out');
select is((select (t ->> 'people')::int from jsonb_array_elements(current_setting('test.n')::jsonb -> 'taps') t where t ->> 'name' = 'support'),
  current_setting('test.tappers')::int + 1, 'taps are counted by person too');
select is(jsonb_array_length(current_setting('test.n')::jsonb -> 'days'), 7, 'one row a day');
select ok(current_setting('test.n') not ilike '%@example.com%' and current_setting('test.n') not like '%1111-1111%', 'no email, no id');
select is(public.owner_numbers('Nowhere/Nothing') ->> 'tz', 'UTC', 'an unknown time zone falls back to UTC');
reset role;

set local role anon;
select throws_ok($$ select public.owner_numbers() $$, '42501', null, 'not without signing in');
reset role;

delete from auth.users where id = '44444444-4444-4444-4444-444444444444';
select is((select count(*)::int from public.not_counted), 0, 'gone with the account');

select * from finish();
rollback;
