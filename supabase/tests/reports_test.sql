-- pgTAP: reported problems are seen only by the person and the founder, who alone answers.
begin;
create extension if not exists pgtap with schema extensions;
select plan(25);
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice-r@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'bob-r@example.com'),
  ('33333333-3333-3333-3333-333333333333', 'boss-r@example.com');
update public.profiles set display_name = 'Ralice' where id = '11111111-1111-1111-1111-111111111111';
delete from public.founder;
insert into public.founder values ('33333333-3333-3333-3333-333333333333');
create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select lives_ok($$ insert into public.problem_reports (what, place, how_often, screenshots) values ('Weight not saved', 'log', 'always', array['11111111-1111-1111-1111-111111111111/a.jpg']) $$, 'Alice reports a problem');
select is((select status from public.problem_reports), 'new', 'it starts new');
select throws_ok($$ insert into public.problem_reports (what, status) values ('x', 'fixed') $$, '42501', null, 'she can''t say it''s fixed');
select throws_ok($$ insert into public.problem_reports (what, user_id) values ('x', '22222222-2222-2222-2222-222222222222') $$, '42501', null, 'nor report in someone else''s name');
select throws_ok($$ insert into public.problem_reports (what, screenshots) values ('x', array['22222222-2222-2222-2222-222222222222/b.jpg']) $$, '42501', null, 'nor point at someone else''s screenshot');
select throws_ok($$ insert into public.problem_reports (what) values ('   ') $$, '23514', null, 'an empty report is refused');
update public.problem_reports set reply = 'me', status = 'fixed';
select is((select count(*)::int from public.problem_reports where reply is not null or status <> 'new'), 0, 'she can''t answer it herself');
select is(public.new_problem_reports(), 0, 'and doesn''t see how many others reported');
select is((select count(*)::int from public.problem_reports_all()), 0, 'nor their reports');
select lives_ok($$ insert into public.problem_reports (what) select 'again ' || n from generate_series(1, 9) n $$, '10 a day are fine');
select throws_like($$ insert into public.problem_reports (what) values ('one more') $$, 'You sent 10 reports today%', 'the 11th waits for tomorrow');

select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
select is((select count(*)::int from public.problem_reports), 0, 'Bob doesn''t see Alice''s reports');

reset role;
insert into storage.objects (bucket_id, name) values ('report-screenshots', '11111111-1111-1111-1111-111111111111/a.jpg');
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
select is((select count(*)::int from storage.objects where bucket_id = 'report-screenshots'), 0, 'nor her screenshot, even as a friend could');

select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select is((select name || ' ' || place from public.problem_reports_all() where what = 'Weight not saved'), 'Ralice log', 'the founder sees it, with her name');
select is(public.new_problem_reports() - (select count(*)::int from public.problem_reports where status = 'new' and user_id <> '11111111-1111-1111-1111-111111111111'), 10, 'and how many are new');
select is((select count(*)::int from storage.objects where bucket_id = 'report-screenshots' and name like '1111%'), 1, 'and the screenshot');
update public.problem_reports set status = 'fixed', reply = 'Fixed, thanks!' where what = 'Weight not saved';
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select is((select status || ': ' || reply from public.problem_reports where what = 'Weight not saved'), 'fixed: Fixed, thanks!', 'Alice sees the answer');

-- Messages to the owner: emailed by the server function, readable only by who wrote them.
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select ok(has_column_privilege('service_role', 'public.profiles', 'display_name', 'SELECT')
  and has_column_privilege('service_role', 'public.messages', 'emailed_at', 'UPDATE')
  and has_table_privilege('service_role', 'public.messages', 'DELETE'),
  'the message function may read names, mark a message emailed and take back one that failed');
select ok(has_table_privilege('service_role', 'public.allowed_emails', 'SELECT') and has_table_privilege('service_role', 'public.founder', 'SELECT'),
  'the invitation function may read the invitation list and who the founder is');
select lives_ok($$ insert into public.messages (topic, body) values ('feedback', 'A beep on the timer?') $$, 'Alice writes to the owner');
select throws_ok($$ insert into public.messages (body, emailed_at) values ('x', now()) $$, '42501', null, 'she can''t mark it emailed');
select lives_ok($$ insert into public.messages (body) select 'again ' || n from generate_series(1, 9) n $$, '10 messages a day are fine');
select throws_like($$ insert into public.messages (body) values ('one more') $$, 'You sent 10 messages today%', 'the 11th waits for tomorrow');
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select lives_ok($$ insert into public.messages (body) select 'test ' || n from generate_series(1, 12) n $$, 'the founder has no daily limit');
select is((select count(*)::int from public.messages where user_id = '11111111-1111-1111-1111-111111111111'), 0, 'nobody else reads them, not even the founder: they''re in her inbox');

select * from finish();
rollback;
