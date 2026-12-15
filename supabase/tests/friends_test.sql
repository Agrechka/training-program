-- pgTAP: friends, requests, blocking, and the founder.
begin;
create extension if not exists pgtap with schema extensions;
select plan(72);

update public.profiles set visibility = 'private';
delete from public.founder;
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'bob@example.com'),
  ('33333333-3333-3333-3333-333333333333', 'carol@example.com'),
  ('44444444-4444-4444-4444-444444444444', 'noname@example.com');
update public.profiles set display_name = 'Zalice Q' where id = '11111111-1111-1111-1111-111111111111'; -- private
update public.profiles set display_name = 'Zbob Q' where id = '22222222-2222-2222-2222-222222222222'; -- private
update public.profiles set display_name = 'Zcarol Q', visibility = 'public' where id = '33333333-3333-3333-3333-333333333333';

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create function pg_temp.alice() returns uuid language sql as $$ select '11111111-1111-1111-1111-111111111111'::uuid $$;
create function pg_temp.bob() returns uuid language sql as $$ select '22222222-2222-2222-2222-222222222222'::uuid $$;
create function pg_temp.carol() returns uuid language sql as $$ select '33333333-3333-3333-3333-333333333333'::uuid $$;

-- Alice (private) and Carol (public) each have an achievement.
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
insert into public.achievements (discipline, name, grade, style) values ('boulder', 'Alice send', '7C', 'flash');
insert into public.pauses (reason) values ('finger injury');
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
insert into public.achievements (discipline, name, grade, style) values ('route', 'Carol send', '8a', 'redpoint');

-- ---- Bob finds and asks
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
select is((select string_agg(name || ':' || relation, ',' order by name) from public.search_people('q') ), null, 'one letter finds nobody');
select is((select string_agg(name || ':' || relation, ',') from public.search_people('zAlice')), 'Zalice Q:none', 'a private person can be found by name');
select is((select count(*)::int from public.search_people('%%')), 0, 'wildcards are plain text');
select is((select string_agg(name, ',') from public.search_people(' Alice@Example.com ')), 'Zalice Q', 'a whole email address finds her, any case');
select is((select count(*)::int from public.search_people('alice@example')), 0, 'part of an address finds nobody');
select is((select count(*)::int from public.search_people('%@example.com')), 0, 'nor does a wildcard');
select is((select string_agg(name, ',') from public.search_people('noname@example.com')), 'A climber without a name yet', 'someone without a name yet can be found by email');
select is((select count(*)::int from public.achievements), 1, 'Bob sees only public Carol''s achievement');
delete from public.achievements;
select is((select count(*)::int from public.achievements), 1, 'and can''t delete it');
select is((select count(*)::int from public.feed), 0, 'but she isn''t in his activity: not a friend');
select is((select count(*)::int from public.activity()), 0, 'nor in the fast one');
select is((select visible from public.person(pg_temp.alice())), false, 'Alice''s profile is private');
select is(public.ask_friend(pg_temp.alice()), 'asked', 'Bob asks');
select is(public.ask_friend(pg_temp.alice()), 'asked', 'twice is fine');
select is((select count(*)::int from public.achievements), 1, 'asking shows nothing yet');
select throws_ok($$ select public.accept_friend(pg_temp.alice()) $$, 'This request was withdrawn.', 'he can''t accept his own request');
select throws_ok($$ insert into public.friendships (requester_id, addressee_id, accepted) values (pg_temp.alice(), pg_temp.bob(), true) $$,
  '42501', null, 'nor write a friendship himself');
select throws_ok($$ update public.friendships set accepted = true $$, '42501', null, 'nor change one');
select throws_ok($$ select public.ask_friend(pg_temp.bob()) $$, 'You can’t add this person.', 'nobody befriends themselves');

-- ---- Alice accepts
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select is((select string_agg(name || ':' || relation, ',') from public.my_people()), 'Zbob Q:asks_me', 'Alice sees the request');
select is(public.accept_friend(pg_temp.bob()), 'friend', 'and accepts');
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
select is((select string_agg(title, ',') from public.feed), 'Alice send', 'now Alice is in Bob''s activity, though private');
select is((select string_agg(title, ',') from public.activity()), 'Alice send', 'the fast one agrees');
select is((select count(*)::int from public.pauses), 0, 'but not why she paused');
select lives_ok($$ insert into public.comments (achievement_id, body) select id, 'Wow' from public.achievements where name = 'Alice send' $$, 'and he can comment');
select lives_ok($$ insert into public.comments (achievement_id, body) select id, 'Nice' from public.achievements where name = 'Carol send' $$, 'also on a public profile');
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select is((select count(*)::int from public.achievements), 1, 'Carol still doesn''t see private Alice');
select is((select count(*)::int from public.friendships), 0, 'nor who is friends with whom');

-- ---- A request both ways is a friendship
select is(public.ask_friend(pg_temp.alice()), 'asked', 'Carol asks Alice');
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select is(public.ask_friend(pg_temp.carol()), 'friend', 'Alice asks back: friends');
select is(public.remove_friend(pg_temp.carol()), 'none', 'and removes her');
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select is((select count(*)::int from public.achievements), 1, 'a removed friend no longer sees a private profile');

-- ---- Alice blocks Bob
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
insert into public.comments (achievement_id, body) select id, 'Go Carol' from public.achievements where name = 'Carol send';
reset role;
insert into public.fist_bumps (user_id, achievement_id) select pg_temp.bob(), id from public.achievements where name in ('Alice send', 'Carol send');
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select is(public.block_person(pg_temp.bob()), 'blocked', 'Alice blocks Bob');
select is((select count(*)::int from public.fist_bumps_on('{}', (select array_agg(id) from public.achievements))), 0, 'his fist bumps are out of her sight too');
reset role;
select is((select count(*)::int from public.fist_bumps b join public.achievements a on a.id = b.achievement_id where b.user_id = pg_temp.bob() and a.name in ('Alice send', 'Carol send')), 1, 'gone from her things, kept on Carol''s');
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select is((select count(*)::int from public.comments where body = 'Wow'), 0, 'his comments on her profile are gone');
select is((select string_agg(body, ',') from public.comments), 'Go Carol', 'and she no longer sees the ones he wrote elsewhere');
select is((select string_agg(name || ':' || relation, ',') from public.my_people()), 'Zbob Q:blocked', 'he is in her blocked list, not her friends');
update public.profiles set visibility = 'public' where id = pg_temp.alice();
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
select is((select string_agg(name, ',') from public.achievements), 'Carol send', 'Bob doesn''t see her, even public');
select is((select count(*)::int from public.activity()), 0, 'nor in his activity');
select is((select string_agg(body, ',') from public.comments), 'Nice', 'nor her comments elsewhere; his own stay');
select is((select count(*)::int from public.search_people('zalice')) + (select count(*)::int from public.person(pg_temp.alice()))
  + (select count(*)::int from public.my_people()), 0, 'she doesn''t exist for him');
select throws_ok($$ select public.ask_friend(pg_temp.alice()) $$, 'You can’t add this person.', 'he can''t ask');
select throws_ok($$ select * from public.user_blocks $$, '42501', null, 'nor look up blocks');
select throws_ok($$ select public.blocked_between(pg_temp.alice(), pg_temp.bob()) $$, '42501', null, 'in any way');
reset role;
select set_config('test.alice_send', (select id::text from public.achievements where name = 'Alice send'), false);
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
select throws_ok($$ insert into public.comments (achievement_id, body) values (current_setting('test.alice_send')::uuid, 'x') $$, '42501', null, 'or comment');
select is(public.unblock_person(pg_temp.alice()), 'none', 'unblocking from his side does nothing');
select is((select count(*)::int from public.person(pg_temp.alice())), 0, 'he is still blocked');
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select is(public.unblock_person(pg_temp.bob()), 'none', 'Alice unblocks: not friends again');

-- ---- Names and the founder
select pg_temp.as_user('44444444-4444-4444-4444-444444444444');
select throws_like($$ select public.ask_friend(pg_temp.carol()) $$, 'Add your name%', 'asking needs a name');
select throws_ok($$ insert into public.founder values (auth.uid()) $$, '42501', null, 'nobody makes themselves the founder');
reset role;
insert into public.founder values (pg_temp.carol());
insert into auth.users (id, email) values ('55555555-5555-5555-5555-555555555555', 'new@example.com');
select is((select string_agg((requester_id = pg_temp.carol() and addressee_id = '55555555-5555-5555-5555-555555555555' and not accepted)::text, ',') from public.friendships where pg_temp.carol() in (requester_id, addressee_id)), 'true', 'the founder asks new people, and only them');
select pg_temp.as_user('55555555-5555-5555-5555-555555555555');
select is((select count(*)::int from public.activity()), 0, 'nothing is shared before they answer');
select is((select name || ' ' || relation from public.suggested_friend()), 'Zcarol Q asks_me', 'they see who asks');
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select is((select count(*)::int from public.suggested_friend()), 0, 'the founder has no request from themselves');
select is(public.can_view('55555555-5555-5555-5555-555555555555'), false, 'and can''t see the new person''s training yet');
select throws_ok($$ select public.accept_friend('55555555-5555-5555-5555-555555555555') $$, 'P0001', 'This request was withdrawn.', 'nor accept for them');
set local role anon;
select throws_ok($$ select * from public.search_people('zalice') $$, '42501', null, 'signed-out visitors can''t search');
select throws_ok($$ select * from public.activity() $$, '42501', null, 'or read activity');

-- ---- Unique names, and the welcome
reset role;
select pg_temp.as_user('55555555-5555-5555-5555-555555555555');
select throws_ok($$ update public.profiles set display_name = ' zALICE.q' where id = auth.uid() $$, '23505', null, 'a name can be used once, however it is written');
select throws_ok($$ update public.profiles set display_name = '…' where id = auth.uid() $$, '23514', null, 'and needs a letter or number');
select lives_ok($$ update public.profiles set display_name = 'Znew Q' where id = auth.uid() $$, 'a free name is fine');
select is(public.accept_friend(pg_temp.carol()), 'friend', 'they can accept the founder');
select is((select count(*)::int from public.suggested_friend()), 0, 'and aren''t asked again');
select is(public.remove_friend(pg_temp.carol()), 'none', 'nor after declining or removing');
select is((select count(*)::int from public.suggested_friend()), 0, 'the request doesn''t come back');
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select public.block_person('55555555-5555-5555-5555-555555555555');
select pg_temp.as_user('55555555-5555-5555-5555-555555555555');
select is((select count(*)::int from public.suggested_friend()), 0, 'nor to someone the founder blocked');
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
update public.profiles set display_name = 'Zalice Renamed' where id = auth.uid();
select is((select author_name from public.comments where body = 'Go Carol'), 'Zalice Renamed', 'comments follow a new name');

reset role;
update public.profiles set display_name = 'Name Test' where id = '11111111-1111-1111-1111-111111111111';
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
select is(public.name_taken('name.TEST'), true, 'a taken name is known before saving');
select is(public.name_taken('Name Test 2'), false, 'a free one too');
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select is(public.name_taken('Name Test'), false, 'my own name isn''t taken');
set local role anon;
select throws_ok($$ select public.name_taken('Name Test') $$, '42501', null, 'visitors can''t check names');
reset role;
select * from finish();
rollback;
