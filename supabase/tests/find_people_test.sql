-- pgTAP: finding climbers. Who an empty box lists, what letters and email addresses find, and who never shows.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

update public.profiles set visibility = 'private';
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'me@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'pub@example.com'),
  ('33333333-3333-3333-3333-333333333333', 'priv@example.com'),
  ('44444444-4444-4444-4444-444444444444', 'friend@example.com'),
  ('55555555-5555-5555-5555-555555555555', 'blocker@example.com'),
  ('66666666-6666-6666-6666-666666666666', 'noname@example.com');
update public.profiles set display_name = case id
  when '11111111-1111-1111-1111-111111111111' then 'Xyzed Me'
  when '22222222-2222-2222-2222-222222222222' then 'Anna Xyzmartin'
  when '33333333-3333-3333-3333-333333333333' then 'Xyzmaya Private'
  when '44444444-4444-4444-4444-444444444444' then 'Fay Friend'
  when '55555555-5555-5555-5555-555555555555' then 'Xyzmo Blocker' end,
  visibility = case when id = '33333333-3333-3333-3333-333333333333' then 'private' else 'public' end
  where id::text like '_1111111%' or id::text ~ '^[2-6]{8}';
insert into public.friendships (requester_id, addressee_id, accepted) values
  ('11111111-1111-1111-1111-111111111111', '44444444-4444-4444-4444-444444444444', true);
insert into public.user_blocks (blocker_id, blocked_id) values ('55555555-5555-5555-5555-555555555555', '11111111-1111-1111-1111-111111111111');

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create function pg_temp.found(q text, skip int default 0, n int default 20) returns text language sql as $$
  select string_agg(name || ':' || relation || ':' || case when public then 'public' else 'private' end, ', ') from public.find_people(q, skip, n) $$;

select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select is(pg_temp.found(''), 'Anna Xyzmartin:none:public, Fay Friend:friend:public',
  'empty: public ones A–Z, friends too; not me, not private, not without a name, not someone who blocked me');
select is(pg_temp.found('xyzm'), 'Xyzmaya Private:none:private, Anna Xyzmartin:none:public',
  'letters: names starting with it first, then names with a word starting with it; private ones too');
select is(pg_temp.found(' XYZMA '), 'Xyzmaya Private:none:private, Anna Xyzmartin:none:public', 'any case, spaces around ignored');
select is(pg_temp.found('yzmart'), null, 'the middle of a word finds nobody');
select is(pg_temp.found('Priv@Example.com'), 'Xyzmaya Private:none:private', 'a whole email address finds that one');
select is(pg_temp.found('priv@example'), null, 'part of an address finds nobody');
select is(pg_temp.found('%'), null, 'wildcards are plain letters');
select is(pg_temp.found('', 1, 1), 'Fay Friend:friend:public', 'page by page');
select is((select count(*)::int from public.find_people('', 0, 1000)), 2, 'at most 50 a page, and no error');
select pg_temp.as_user('55555555-5555-5555-5555-555555555555');
select is((select count(*)::int from public.find_people('xyzed')), 0, 'blocked either way');

reset role;
set role anon;
select throws_ok($$ select * from public.find_people('') $$, '42501', null, 'not for someone not logged in');
reset role;
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
select is(pg_temp.found('xyzed'), 'Xyzed Me:none:public', 'others find me');

select * from finish();
rollback;
