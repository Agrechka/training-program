-- pgTAP: profile pictures. Each person sets only their own; a photo is seen by whoever sees their profile.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice-p@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'bob-p@example.com'),
  ('33333333-3333-3333-3333-333333333333', 'eve-p@example.com');
insert into public.friendships values ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', true);
insert into storage.objects (bucket_id, name, owner_id) values ('profile-photos', '11111111-1111-1111-1111-111111111111/a.jpg', '11111111-1111-1111-1111-111111111111');
create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select lives_ok($$ update public.profiles set avatar = '{"theme":"van","who":"w","skin":1}', mantra = 'Crimp hard' where id = auth.uid() $$, 'Alice picks a character and writes a mantra');
select throws_ok($$ update public.profiles set mantra = repeat('a', 101) where id = auth.uid() $$, '23514', null, 'of 100 characters at most');
select throws_ok($$ update public.profiles set mantra = '' where id = auth.uid() $$, '23514', null, 'and not empty: none is null');
select lives_ok($$ update public.profiles set photo_path = '11111111-1111-1111-1111-111111111111/a.jpg' where id = auth.uid() $$, 'and her own photo');
select throws_ok($$ update public.profiles set photo_path = '22222222-2222-2222-2222-222222222222/b.jpg' where id = auth.uid() $$, '23514', null, 'not a photo from someone else''s folder');
select throws_ok($$ update public.profiles set avatar = '"van"' where id = auth.uid() $$, '23514', null, 'a look is an object');
select throws_ok($$ update public.profiles set avatar = jsonb_build_object('x', repeat('a', 500)) where id = auth.uid() $$, '23514', null, 'and a small one');
update public.profiles set avatar = '{"theme":"gumby","who":"m"}' where id = '22222222-2222-2222-2222-222222222222';
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
select is((select avatar->>'theme' from public.profiles where id = '22222222-2222-2222-2222-222222222222'), null, 'nobody changes someone else''s picture');
select is((select avatar->>'theme' from public.profiles where id = '11111111-1111-1111-1111-111111111111'), 'van', 'her friend sees her character');
select is((select count(*)::int from storage.objects where bucket_id = 'profile-photos'), 1, 'and her photo');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('profile-photos', '11111111-1111-1111-1111-111111111111/x.jpg') $$, '42501', null, 'but can''t put a photo in her folder');
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select is((select count(*)::int from storage.objects where bucket_id = 'profile-photos'), 0, 'a stranger doesn''t see her private photo');
select is((select avatar->>'theme' || ' ' || coalesce(photo_path, 'no photo') || ' ' || coalesce(mantra, 'no mantra') from public.pictures(array['11111111-1111-1111-1111-111111111111'::uuid])), 'van no photo no mantra',
  'but sees her character, like her name, for a friend request');
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
select is((select photo_path from public.pictures(array['11111111-1111-1111-1111-111111111111'::uuid])), '11111111-1111-1111-1111-111111111111/a.jpg', 'her friend gets her photo');
select is((select mantra from public.pictures(array['11111111-1111-1111-1111-111111111111'::uuid])), 'Crimp hard', 'and her mantra');
reset role;
insert into public.user_blocks (blocker_id, blocked_id) values ('11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333333');
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select is((select count(*)::int from public.pictures(array['11111111-1111-1111-1111-111111111111'::uuid])), 0, 'someone she blocked gets nothing');
select * from finish();
rollback;
