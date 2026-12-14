-- pgTAP: exercise library, search, images.
begin;
create extension if not exists pgtap with schema extensions;
select plan(33);

-- Ignore whatever is already in the local database (rolled back at the end).
update public.profiles set visibility = 'private';
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'bob@example.com'),
  ('33333333-3333-3333-3333-333333333333', 'carol@example.com');
update public.profiles set display_name = 'Alice', visibility = 'public' where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set display_name = 'Bob' where id = '22222222-2222-2222-2222-222222222222'; -- private
update public.profiles set display_name = 'Carol' where id = '33333333-3333-3333-3333-333333333333';

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

-- ---- Alice: blocks fill the library
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
insert into public.cycles (name, goal, climbing) values ('A', 'g', 'both');
select public.create_program('{"theme":"strength","weeks":4,"exercises":[
  {"name":"Max hangs","movement_key":"max-hang","type":"HANG","grip":"half_crimp","target":{"sets":5,"seconds":10,"edge_mm":20}},
  {"name":"Max hangs open","movement_key":"max-hang","type":"HANG","grip":"open_hand","target":{"sets":5,"seconds":10,"edge_mm":20}},
  {"name":"Weighted pull-ups","movement_key":"weighted-pullup","type":"REPS","target":{"sets":3,"reps":3}}]}');
select is((select count(*)::int from public.exercise_library), 3, 'each exercise of a block gets a library entry, one per grip');
select is((select count(*)::int from public.exercises e join public.exercise_library l on l.id = e.library_id
  and l.movement_key = e.movement_key and l.grip is not distinct from e.grip), 3, 'block exercises link to the right entry');
select public.finish_block((select id from public.programs));
select public.create_program('{"theme":"strength","weeks":4,"exercises":[
  {"name":"Weighted pull-ups","movement_key":"weighted-pullup","type":"REPS","target":{"sets":3,"reps":4}}]}');
select is((select count(*)::int from public.exercise_library), 3, 'a second block reuses the entry');

update public.exercise_library set description = 'Full lock-off at 100% effort', name = 'Heavy pull-ups',
  image_path = '11111111-1111-1111-1111-111111111111/a.jpg' where movement_key = 'weighted-pullup';
select is((select count(*)::int from public.exercises where name = 'Heavy pull-ups'), 2, 'renaming reaches the blocks');
select throws_ok($$ update public.exercise_library set image_path = '22222222-2222-2222-2222-222222222222/a.jpg' $$,
  '23514', null, 'an entry cannot point at someone else''s image');
select throws_ok($$ insert into public.exercise_library (name, movement_key, type) values ('x', 'weighted-pullup', 'REPS') $$,
  '23505', null, 'the same exercise cannot be in a library twice');
select lives_ok($$ insert into storage.objects (bucket_id, name) values ('exercise-images', '11111111-1111-1111-1111-111111111111/a.jpg') $$,
  'Alice uploads to her folder');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('exercise-images', '22222222-2222-2222-2222-222222222222/b.jpg') $$,
  '42501', null, 'but not to Bob''s');

update public.exercise_library set icon = 'weighted-pull-up', color = 'blue', focus = '{pull,strength}' where movement_key = 'weighted-pullup';
select throws_ok($$ update public.exercise_library set color = 'pink' $$, '23514', null, 'only the four colours');
select throws_ok($$ update public.exercise_library set focus = '{juggling}' $$, '23514', null, 'only known focuses');
insert into public.logs (week_item_id, rpe) select w.id, 7 from public.week_items w join public.programs p on p.id = w.program_id where p.status = 'active';
select is((select icon || ':' || color from public.feed where kind = 'log'), 'weighted-pull-up:blue', 'the feed shows the exercise''s icon');
select is((select focus::text from public.feed where kind = 'log'), '{pull,strength}', 'and what it trains, for its colour');

-- ---- Bob (private)
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
insert into public.exercise_library (name, movement_key, type, description) values
  ('Weighted pull-ups', 'weighted-pullup', 'REPS', 'secret method');
insert into storage.objects (bucket_id, name) values ('exercise-images', '22222222-2222-2222-2222-222222222222/b.jpg');

-- ---- Carol searches
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select is((select count(*)::int from public.search_exercises()), 3, 'empty search lists public entries only');
select is((select owner_name || ':' || name from public.search_exercises('PULLUPS')), 'Alice:Heavy pull-ups', 'punctuation and case are ignored');
select is((select count(*)::int from public.search_exercises('lock-off heavy')), 1, 'every word may match name or description');
select is((select count(*)::int from public.search_exercises('heavy banana')), 0, 'all words must match');
select is((select name || ':' || icon from public.search_exercises('pull strength')), 'Heavy pull-ups:weighted-pull-up', 'search matches what an exercise trains');
select is((select count(*)::int from public.search_exercises('secret')), 0, 'private descriptions are not searchable');
select is((select count(*)::int from public.search_exercises('100%')), 1, 'wildcard characters are plain text');
select is((select count(*)::int from public.search_exercises('', array['weighted-pullup|REPS|'])), 2, 'recommended exercises can be left out');
select is((select count(*)::int from public.search_exercises('heavy', array['weighted-pullup|HANG|half_crimp'])), 1, 'but only the exact same exercise');
select is((select count(*)::int from public.search_exercises('alice')), 3, 'searching a climber finds their exercises');
select is((select count(*)::int from public.search_exercises('alice heavy')), 1, 'also together with the exercise');
select is((select climbers from public.search_exercises('heavy')), 1, 'the climber count leaves out private people');
select is((select count(*)::int from storage.objects where bucket_id = 'exercise-images'), 1, 'Carol sees Alice''s image, not Bob''s');

update public.exercise_library set description = 'hacked';
delete from public.exercise_library;
select is((select count(*)::int from public.search_exercises() where description = 'hacked'), 0, 'Carol cannot edit');
select is((select count(*)::int from public.search_exercises()), 3, 'or delete Alice''s entries');
select throws_ok($$ insert into public.exercise_library (user_id, name, movement_key, type)
  values ('11111111-1111-1111-1111-111111111111', 'x', 'x', 'REPS') $$, '42501', null, 'or add to Alice''s library');

-- Carol copies it: same identity, now marked as hers.
insert into public.exercise_library (name, movement_key, type) select name, movement_key, type from public.search_exercises('heavy');
select is((select mine from public.search_exercises('heavy')), true, 'a copied exercise is marked as mine');
select is((select climbers from public.search_exercises('heavy')), 2, 'and counts as the same exercise');

-- Alice deletes an entry used in blocks: the blocks stay, and the entry is not recreated.
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
delete from public.exercise_library where user_id = auth.uid() and movement_key = 'weighted-pullup';
select is((select count(*)::int from public.exercises where library_id is null), 2, 'deleting an entry keeps the block exercises');
select is((select count(*)::int from public.exercise_library where user_id = auth.uid()), 2, 'and stays deleted');

update public.profiles set visibility = 'private' where id = auth.uid();
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select is((select count(*)::int from public.search_exercises()) + (select count(*)::int from storage.objects where bucket_id = 'exercise-images'),
  0, 'going private hides entries and images');

select * from finish();
rollback;
