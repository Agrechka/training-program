-- pgTAP: public/private profiles, feed, comments.
begin;
create extension if not exists pgtap with schema extensions;
select plan(43);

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
insert into public.cycles (name, goal, climbing) values ('A', 'Send 7C', 'both');
select public.create_program('{"theme":"strength","weeks":4,
  "exercises":[{"name":"Max hangs","movement_key":"max-hang","type":"HANG","target":{"sets":5,"seconds":10,"added_kg":10,"edge_mm":20}}]}');
insert into public.logs (week_item_id, rpe, note) select id, 7, 'felt strong' from public.week_items;
insert into public.achievements (discipline, name, grade, style) values ('boulder', 'The Mandala', '7C', 'redpoint');
insert into public.week_reviews (program_id, week_no) select id, 1 from public.programs;
select set_config('test.alice_item', (select id::text from public.week_items), false);

select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
insert into public.cycles (name, goal, climbing) values ('B', 'Secret goal', 'both');
select public.create_program('{"theme":"power","weeks":4,
  "exercises":[{"name":"Campus","movement_key":"campus","type":"REPS","target":{"sets":3,"reps":4}}]}');
insert into public.logs (week_item_id, rpe, note) select w.id, 8, 'private note' from public.week_items w join public.programs p on p.id = w.program_id where p.user_id = auth.uid();
insert into public.achievements (discipline, name, grade, style) values ('route', 'Secret route', '8a', 'onsight');

-- ---- Carol (public) looks around
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select is((select count(*)::int from public.programs), 1, 'Carol sees only public Alice''s program');
select is((select goal from public.cycles), 'Send 7C', 'Carol sees Alice''s goal, not Bob''s');
select is((select count(*)::int from public.week_items), 1, 'Carol sees Alice''s week items, not Bob''s');
select is((select count(*)::int from public.logs), 1, 'Carol sees Alice''s log, not Bob''s');
select is((select count(*)::int from public.week_reviews), 0, 'weekly reviews stay private even for public profiles');
select is((select count(*)::int from public.profiles where display_name = 'Bob'), 0, 'private Bob''s profile is hidden');
reset role;
insert into public.friendships (requester_id, addressee_id, accepted) values ('33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', true);
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select is((select string_agg(kind || ':' || title, ',' order by kind) from public.feed), 'achievement:The Mandala,log:Max hangs',
  'feed shows only friends'' logs and achievements');

select lives_ok($$ insert into public.comments (week_item_id, body) select id, 'Strong! 💪' from public.week_items $$,
  'Carol comments on Alice''s exercise');
select lives_ok($$ insert into public.comments (achievement_id, body) select id, 'Congrats on the send!' from public.achievements $$,
  'Carol comments on Alice''s achievement');
select is((select author_name from public.comments limit 1), 'Carol', 'author name is filled in by the server');
select throws_ok($$ insert into public.comments (week_item_id, body) values (gen_random_uuid(), 'x') $$,
  '42501', null, 'cannot comment on a missing exercise');
update public.cycles set goal = 'hacked';
delete from public.cycles;
delete from public.programs;
select is((select goal from public.cycles), 'Send 7C', 'Carol cannot edit or delete Alice''s training program');
select is((select count(*)::int from public.programs), 1, 'or her block');

select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
-- Comments on my things: only for me, new until seen, and then still listed.
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select is(public.new_stokes() || ',' || (select count(*) from public.stokes()), '0,0', 'Carol has none: these are on Alice''s things');
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
insert into public.comments (week_item_id, body) values (current_setting('test.alice_item')::uuid, 'my own');
select is(public.new_stokes(), 2, 'Alice has two; her own don''t count');
delete from public.comments where body = 'my own';
select is((select string_agg(title || ':' || new, ',' order by title) from public.stokes()), 'Max hangs:1,The Mandala:1', 'one on each');
select is((select count(*)::int from public.stokes(1, 1)), 1, 'in pages');
select public.mark_stokes_seen(now() - interval '1 day');
select is(public.new_stokes(), 2, 'newer ones than she saw stay new');
select public.mark_stokes_seen(now() + interval '1 day');
select ok((select at <= now() from public.stokes_seen), 'seen, never ahead of time');
select public.mark_stokes_seen(now() - interval '1 day');
select is(public.new_stokes() || ',' || (select count(*) from public.stokes()), '0,2', 'they stay seen, and stay listed');
select throws_ok('select * from public.stokes_for_me()', '42501', null, 'the inner function is closed');
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select is((select count(*)::int from public.stokes_seen), 0, 'Carol can''t see when Alice looked');
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
-- Fist bumps: on what I may see, once, not on my own, and shown with names.
select throws_ok($$ insert into public.fist_bumps (achievement_id) select id from public.achievements where name = 'Secret route' $$, '42501', null, 'not on my own');
insert into public.fist_bumps (week_item_id) values (current_setting('test.alice_item')::uuid);
select throws_ok($$ insert into public.fist_bumps (week_item_id) values (current_setting('test.alice_item')::uuid) $$, '23505', null, 'only once');
select throws_ok($$ insert into public.fist_bumps (week_item_id, user_id) values (current_setting('test.alice_item')::uuid, '33333333-3333-3333-3333-333333333333') $$, '42501', null, 'not in someone else''s name');
select set_config('test.bob_send', (select id::text from public.achievements where name = 'Secret route'), false);
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select throws_ok($$ insert into public.fist_bumps (achievement_id) values (current_setting('test.bob_send')::uuid) $$, '42501', null, 'Carol can''t on private Bob''s');
select is((select count(*)::int from public.fist_bumps), 0, 'the table shows only my own');
select is((select string_agg(name, ',') from public.fist_bumps_by(current_setting('test.alice_item')::uuid, null)), 'Bob', 'but I see who gave one where I may see the training');
select is((select count(*)::int from public.fist_bumps_on('{}', array[current_setting('test.bob_send')::uuid])), 0, 'and nothing where I may not');
select is((select count(*)::int from public.fist_bumps_by(null, current_setting('test.bob_send')::uuid)), 0, 'nor who');
insert into public.fist_bumps (week_item_id) values (current_setting('test.alice_item')::uuid);
select is((select n || ' ' || mine || ' ' || (latest -> 0 ->> 'name') || ' ' || jsonb_array_length(latest) from public.fist_bumps_on(array[current_setting('test.alice_item')::uuid], '{}')), '2 true Bob 1', 'the count has mine in it, the names only the others');
delete from public.fist_bumps where true;
delete from public.fist_bumps where true;
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select is((select string_agg(name, ',') from public.fist_bumps_by(current_setting('test.alice_item')::uuid, null)), 'Bob', 'nobody else can take it back');
select ok(public.my_data() -> 'fist_bumps_on_my_training' -> 0 ->> 'from' = 'Bob' and public.my_data() ? 'logs', 'it''s in her download, with everything else');
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
-- Bob is private but can still comment on public Alice; his profile stays hidden.
select lives_ok($$ insert into public.comments (week_item_id, body)
  select l.week_item_id, 'Nice' from public.logs l where l.user_id = '11111111-1111-1111-1111-111111111111' $$,
  'a private user can comment on a public friend');

select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select is((select count(*)::int from public.comments), 3, 'Carol sees all comments on Alice''s items');
select is((select count(*)::int from public.comments where author_name = 'Bob'), 1, 'Bob''s comment shows his name');

-- Alice goes private: everything disappears for people who aren't friends, including comments.
reset role;
delete from public.friendships;
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
update public.profiles set visibility = 'private' where id = '11111111-1111-1111-1111-111111111111';
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select is((select count(*)::int from public.cycles) + (select count(*)::int from public.programs) + (select count(*)::int from public.logs)
  + (select count(*)::int from public.achievements) + (select count(*)::int from public.comments), 0,
  'after going private, nothing of Alice''s is visible, comments included');
select throws_ok($$ insert into public.comments (week_item_id, body) values (current_setting('test.alice_item')::uuid, 'x') $$,
  '42501', null, 'nobody can comment on a private profile''s log');

select is((select count(*)::int from public.fist_bumps_on(array[current_setting('test.alice_item')::uuid], '{}')), 0, 'nor see its fist bumps');
-- Alice can delete a comment on her own item.
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
delete from public.comments where author_name = 'Bob';
select is((select count(*)::int from public.comments), 2, 'owner can delete comments on her items');
select lives_ok($$ insert into public.comments (week_item_id, body) select id, 'Thanks' from public.week_items $$, 'and comment on her own exercise');
delete from public.logs;
select is((select count(*)::int from public.comments), 3, 'clearing a log keeps the comments');
delete from public.programs;
select is((select count(*)::int from public.exercises) + (select count(*)::int from public.week_items)
  + (select count(*)::int from public.comments where week_item_id is not null), 0, 'deleting a block deletes its weeks and comments');

select * from finish();
rollback;
