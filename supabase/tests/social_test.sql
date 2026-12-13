-- pgTAP: public/private profiles, feed, comments.
begin;
create extension if not exists pgtap with schema extensions;
select plan(18);

-- Ignore whatever is already in the local database (rolled back at the end).
update public.profiles set visibility = 'private';
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'bob@example.com'),
  ('33333333-3333-3333-3333-333333333333', 'carol@example.com');
update public.profiles set display_name = 'Alice', visibility = 'public' where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set display_name = 'Bob' where id = '22222222-2222-2222-2222-222222222222'; -- private
update public.profiles set display_name = 'Carol', visibility = 'public' where id = '33333333-3333-3333-3333-333333333333';

-- Alice (public) and Bob (private) each have a block, a log and an achievement.
create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select public.create_program('{"name":"A","theme":"strength","goal":"Send 7C","weeks":4,
  "exercises":[{"name":"Max hangs","movement_key":"max-hang","type":"HANG","target":{"sets":5,"seconds":10,"added_kg":10,"edge_mm":20}}]}');
insert into public.logs (week_item_id, rpe, note) select id, 7, 'felt strong' from public.week_items;
insert into public.achievements (discipline, name, grade, style) values ('boulder', 'The Mandala', '7C', 'redpoint');
insert into public.week_reviews (program_id, week_no) select id, 1 from public.programs;
select set_config('test.alice_log', (select id::text from public.logs), false);

select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
select public.create_program('{"name":"B","theme":"power","goal":"Secret goal","weeks":4,
  "exercises":[{"name":"Campus","movement_key":"campus","type":"REPS","target":{"sets":3,"reps":4}}]}');
insert into public.logs (week_item_id, rpe, note) select w.id, 8, 'private note' from public.week_items w join public.programs p on p.id = w.program_id where p.user_id = auth.uid();
insert into public.achievements (discipline, name, grade, style) values ('route', 'Secret route', '8a', 'onsight');

-- ---- Carol (public) looks around
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select is((select count(*)::int from public.programs), 1, 'Carol sees only public Alice''s program');
select is((select goal from public.programs), 'Send 7C', 'Carol sees Alice''s goal');
select is((select count(*)::int from public.week_items), 1, 'Carol sees Alice''s week items, not Bob''s');
select is((select count(*)::int from public.logs), 1, 'Carol sees Alice''s log, not Bob''s');
select is((select count(*)::int from public.week_reviews), 0, 'weekly reviews stay private even for public profiles');
select is((select count(*)::int from public.profiles where display_name = 'Bob'), 0, 'private Bob''s profile is hidden');
select is((select string_agg(kind || ':' || title, ',' order by kind) from public.feed), 'achievement:The Mandala,log:Max hangs',
  'feed shows only public users'' logs and achievements');

select lives_ok($$ insert into public.comments (log_id, body) select id, 'Strong! 💪' from public.logs $$,
  'Carol comments on Alice''s log');
select lives_ok($$ insert into public.comments (achievement_id, body) select id, 'Congrats on the send!' from public.achievements $$,
  'Carol comments on Alice''s achievement');
select is((select author_name from public.comments limit 1), 'Carol', 'author name is filled in by the server');
select throws_ok($$ insert into public.comments (log_id, body) values (gen_random_uuid(), 'x') $$,
  '42501', null, 'cannot comment on a missing log');
update public.programs set goal = 'hacked';
select is((select goal from public.programs), 'Send 7C', 'Carol cannot edit Alice''s block');

select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
-- Bob is private but can still comment on public Alice; his profile stays hidden.
select lives_ok($$ insert into public.comments (log_id, body)
  select l.id, 'Nice' from public.logs l where l.user_id = '11111111-1111-1111-1111-111111111111' $$,
  'a private user can comment on a public friend');

select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select is((select count(*)::int from public.comments), 3, 'Carol sees all comments on Alice''s items');
select is((select count(*)::int from public.comments where author_name = 'Bob'), 1, 'Bob''s comment shows his name');

-- Alice goes private: everything disappears for others, including comments.
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
update public.profiles set visibility = 'private' where id = '11111111-1111-1111-1111-111111111111';
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select is((select count(*)::int from public.programs) + (select count(*)::int from public.logs)
  + (select count(*)::int from public.achievements) + (select count(*)::int from public.comments), 0,
  'after going private, nothing of Alice''s is visible, comments included');
select throws_ok($$ insert into public.comments (log_id, body) values (current_setting('test.alice_log')::uuid, 'x') $$,
  '42501', null, 'nobody can comment on a private profile''s log');

-- Alice can delete a comment on her own item.
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
delete from public.comments where author_name = 'Bob';
select is((select count(*)::int from public.comments), 2, 'owner can delete comments on her items');

select * from finish();
rollback;
