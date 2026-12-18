-- pgTAP: my data is only mine and complete; deleting an account leaves nothing behind.
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'Alice-del@example.com'), ('22222222-2222-2222-2222-222222222222', 'bob-del@example.com');
insert into public.allowed_emails (email) values ('alice-del@example.com'), ('bob-del@example.com');
update public.profiles set display_name = 'Delalice' where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set display_name = 'Delbob' where id = '22222222-2222-2222-2222-222222222222';
insert into public.friendships values ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', true);
create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create function pg_temp.fill(who text) returns void language plpgsql as $$
begin
  perform pg_temp.as_user(who);
  insert into public.cycles (name, goal, climbing) values ('P', 'Goal of ' || who, 'both');
  perform public.create_program('{"theme":"strength","weeks":4,"exercises":[{"name":"Max hangs","movement_key":"max-hang","type":"HANG","target":{"sets":5,"seconds":10,"edge_mm":20}}]}');
  insert into public.logs (week_item_id, rpe, note) select w.id, 7, 'note of ' || who from public.week_items w join public.programs p on p.id = w.program_id where p.user_id = auth.uid();
  insert into public.week_reviews (program_id, week_no) select id, 1 from public.programs where user_id = auth.uid();
  insert into public.achievements (discipline, name, grade, style, program_id) select 'boulder', 'Send', '7C', 'flash', id from public.programs where user_id = auth.uid();
  insert into public.pauses (reason) values ('finger');
  insert into public.problem_reports (what) values ('broken for ' || who);
  insert into public.messages (body) values ('hello from ' || who);
end $$;
select pg_temp.fill('11111111-1111-1111-1111-111111111111');
select pg_temp.fill('22222222-2222-2222-2222-222222222222');
insert into public.comments (achievement_id, body) select id, 'from Bob' from public.achievements where user_id = '11111111-1111-1111-1111-111111111111';
insert into public.fist_bumps (achievement_id) select id from public.achievements where user_id = '11111111-1111-1111-1111-111111111111';
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
insert into public.comments (achievement_id, body) select id, 'from Alice' from public.achievements where user_id = '22222222-2222-2222-2222-222222222222';
insert into public.fist_bumps (achievement_id) select id from public.achievements where user_id = '22222222-2222-2222-2222-222222222222';
insert into public.taps (name) values ('support');

select set_config('test.data', public.my_data()::text, false);
select is((select count(*)::int from jsonb_each(current_setting('test.data')::jsonb) where value = '[]'::jsonb and key <> 'planned_blocks'), 0, 'every kind of data is in the download');
select ok(current_setting('test.data') ilike '%alice-del@example.com%', 'with her email');
select ok(position('note of 1111' in current_setting('test.data')) > 0, 'her notes');
select ok(position('from Bob' in current_setting('test.data')) > 0, 'and the comments she got');
select ok(position('note of 2222' in current_setting('test.data')) = 0 and current_setting('test.data') not ilike '%bob-del@%', 'nothing private of Bob''s');

reset role;
insert into storage.objects (bucket_id, name) values ('exercise-images', '11111111-1111-1111-1111-111111111111/p.jpg');
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select throws_like($$ select public.delete_my_account() $$, 'Some photos%', 'no account is deleted while photos remain');
reset role;
update storage.objects set name = 'nobody/p.jpg' where name = '11111111-1111-1111-1111-111111111111/p.jpg';
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select lives_ok($$ select public.delete_my_account() $$, 'Alice deletes her account');
reset role;
select is((select count(*)::int from auth.users where id = '11111111-1111-1111-1111-111111111111') + (select count(*)::int from public.profiles where id = '11111111-1111-1111-1111-111111111111'), 0, 'she is gone');
-- Every table, found by itself, so a new one can't be forgotten.
create function pg_temp.rows_with(needle text) returns text language plpgsql as $$
declare t text; n int; out text := '';
begin
  for t in select c.oid::regclass::text from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' loop
    execute format('select count(*) from %s x where to_jsonb(x)::text ilike %L', t, '%' || needle || '%') into n;
    if n > 0 then out := out || t || ' '; end if;
  end loop;
  return out;
end $$;
select is(pg_temp.rows_with('11111111-1111-1111-1111-111111111111'), '', 'no table mentions her');
select is(pg_temp.rows_with('alice-del@example.com') || pg_temp.rows_with('Delalice') || pg_temp.rows_with('from Alice'), '', 'nor her email, name or comments');
select is((select count(*)::int from public.logs where user_id = '22222222-2222-2222-2222-222222222222') + (select count(*)::int from public.achievements where user_id = '22222222-2222-2222-2222-222222222222')
  + (select count(*)::int from public.allowed_emails where email = 'bob-del@example.com'), 3, 'Bob''s training and invitation stay');
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select throws_ok($$ insert into public.cycles (name, goal, climbing) values ('x', 'x', 'both') $$, '23503', null, 'a sign-in left open can''t write');
select is((select count(*)::int from public.my_people()), 0, 'nor see anyone');
set local role anon;
select throws_ok($$ select public.my_data() $$, '42501', null, 'signed-out visitors can''t download');
select throws_ok($$ select public.delete_my_account() $$, '42501', null, 'or delete');
select * from finish();
rollback;
