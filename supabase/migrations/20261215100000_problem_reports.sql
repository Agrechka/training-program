-- "Report a problem": a form in the app instead of an email. The person who reported sees their own
-- reports and the answer; the founder sees all of them, answers, and marks how far each one is.
create function public.is_founder() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.founder f where f.user_id = auth.uid())
$$;

create table public.problem_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  -- The person's answers.
  what text not null check (length(trim(what)) between 1 and 4000),
  place text check (place in ('week', 'plan', 'log', 'exercises', 'friends', 'profile', 'other')),
  expected text check (length(expected) <= 4000),
  how_often text check (how_often in ('always', 'sometimes', 'once', 'untried')),
  -- Screenshots: up to 3, in the person's own folder of the private 'report-screenshots' bucket.
  screenshots text[] not null default '{}' check (cardinality(screenshots) <= 3),
  -- Sent by the app, as the page says: for whoever looks into it, later an agent too.
  app_version text check (length(app_version) <= 40),
  device text check (length(device) <= 400),
  screen text check (length(screen) <= 40),
  errors text[] not null default '{}' check (cardinality(errors) <= 10),
  -- The founder's side.
  status text not null default 'new' check (status in ('new', 'looking', 'fixed', 'not_a_bug')),
  reply text check (length(reply) <= 4000),
  replied_at timestamptz
);
create index problem_reports_user on public.problem_reports (user_id, created_at desc);
create index problem_reports_open on public.problem_reports (created_at desc) where status = 'new';
alter table public.problem_reports enable row level security;
create policy problem_reports_read on public.problem_reports for select to authenticated
  using (user_id = auth.uid() or public.is_founder());
create policy problem_reports_insert on public.problem_reports for insert to authenticated
  with check (user_id = auth.uid() and status = 'new' and reply is null
    and not exists (select 1 from unnest(screenshots) s where split_part(s, '/', 1) <> auth.uid()::text));
create policy problem_reports_answer on public.problem_reports for update to authenticated
  using (public.is_founder()) with check (public.is_founder());
revoke all on public.problem_reports from anon, authenticated;
grant select on public.problem_reports to authenticated;
grant insert (what, place, expected, how_often, screenshots, app_version, device, screen, errors) on public.problem_reports to authenticated;
grant update (status, reply, replied_at) on public.problem_reports to authenticated;

-- At most 10 a day per person: enough for real problems, not for flooding.
create function public.problem_reports_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.problem_reports r where r.user_id = new.user_id and r.created_at > now() - interval '1 day') >= 10 then
    raise exception 'You sent 10 reports today. Please try again tomorrow.';
  end if;
  return new;
end $$;
create trigger problem_reports_limit before insert on public.problem_reports
  for each row execute function public.problem_reports_limit();

-- Who reported, with the name they have now: for the founder's list.
create function public.problem_reports_all(skip int default 0, n int default 30)
returns table (id uuid, user_id uuid, name text, created_at timestamptz, what text, place text, expected text,
               how_often text, screenshots text[], app_version text, device text, screen text, errors text[],
               status text, reply text, replied_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select r.id, r.user_id, coalesce(nullif(p.display_name, ''), 'Climber'), r.created_at, r.what, r.place, r.expected,
         r.how_often, r.screenshots, r.app_version, r.device, r.screen, r.errors, r.status, r.reply, r.replied_at
    from public.problem_reports r join public.profiles p on p.id = r.user_id
   where public.is_founder()
   order by r.status = 'new' desc, r.created_at desc
   limit least(greatest(n, 1), 100) offset greatest(skip, 0)
$$;
create function public.new_problem_reports() returns int
language sql stable security definer set search_path = '' as $$
  select case when public.is_founder() then (select count(*)::int from public.problem_reports where status = 'new') else 0 end
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('report-screenshots', 'report-screenshots', false, 2097152, array['image/jpeg']);
-- Not like exercise photos: friends can't see these. Only the person and the founder.
create policy report_screenshots_read on storage.objects for select to authenticated
  using (bucket_id = 'report-screenshots' and (split_part(name, '/', 1) = auth.uid()::text or public.is_founder()));
create policy report_screenshots_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'report-screenshots' and split_part(name, '/', 1) = auth.uid()::text);
create policy report_screenshots_delete on storage.objects for delete to authenticated
  using (bucket_id = 'report-screenshots' and split_part(name, '/', 1) = auth.uid()::text);

-- "Delete my account" removes these screenshots too, so it checks both places.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not signed in'; end if;
  if exists (select 1 from storage.objects where bucket_id in ('exercise-images', 'report-screenshots') and split_part(name, '/', 1) = uid::text) then
    raise exception 'Some photos couldn’t be deleted yet. Please try again.';
  end if;
  delete from public.allowed_emails where email = (select lower(u.email) from auth.users u where u.id = uid);
  delete from auth.users where id = uid;
end $$;

-- "Download my data" gets them too.
alter function public.my_data() rename to my_data_before_reports;
create function public.my_data() returns jsonb
language sql stable security definer set search_path = '' as $$
  select public.my_data_before_reports() || jsonb_build_object(
    'problem_reports', (select coalesce(jsonb_agg(to_jsonb(r) - 'user_id' order by r.created_at), '[]') from public.problem_reports r where r.user_id = auth.uid()))
$$;

revoke execute on function public.is_founder(), public.problem_reports_limit(), public.problem_reports_all(int, int), public.new_problem_reports(),
  public.my_data(), public.my_data_before_reports() from public, anon, authenticated;
grant execute on function public.is_founder(), public.problem_reports_all(int, int), public.new_problem_reports(), public.my_data() to authenticated;
