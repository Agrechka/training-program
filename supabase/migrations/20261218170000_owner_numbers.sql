-- The owner's "Numbers" screen (decision 2026-12-18-owner-numbers.md): how the app is used, worked out by the
-- database each time it's asked, for the founder alone. Totals only, never a name or an email. The founder's
-- account and any in not_counted (her other accounts) are left out of every figure.

-- Other accounts of the owner's, left out of the numbers. Nobody reads or writes it through the app; rows are added
-- with a command on the database. Gone with the account.
create table public.not_counted (
  user_id uuid primary key references public.profiles (id) on delete cascade
);
alter table public.not_counted enable row level security;
revoke all on public.not_counted from anon, authenticated;

create function public.owner_numbers(tz text default 'Europe/Paris', days int default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  zone text := case when exists (select 1 from pg_catalog.pg_timezone_names where name = tz) then tz else 'UTC' end;
  n int := least(greatest(coalesce(days, 30), 1), 366);
  today date := (now() at time zone zone)::date;
  result jsonb;
begin
  if not public.is_founder() then raise exception 'Only the owner sees these numbers' using errcode = '42501'; end if;

  with x as (select user_id as id from public.founder union select user_id from public.not_counted),
  xe as (select lower(u.email) as e from auth.users u where u.id in (select id from x)),
  people as (select u.id, u.created_at from auth.users u where u.id not in (select id from x)),
  opened as (
    select (r.created_at at time zone zone)::date as d, r.user_id::uuid as u from auth.refresh_tokens r
     where r.user_id ~ '^[0-9a-f-]{36}$' and r.user_id::uuid in (select id from people)
    union select (u.last_sign_in_at at time zone zone)::date, u.id from auth.users u where u.last_sign_in_at is not null and u.id in (select id from people)),
  acted as (
    select (logged_at at time zone zone)::date as d, user_id as u from public.logs
    union select (created_at at time zone zone)::date, author_id from public.comments
    union select (created_at at time zone zone)::date, user_id from public.fist_bumps
    union select (created_at at time zone zone)::date, user_id from public.messages
    union select (created_at at time zone zone)::date, user_id from public.problem_reports
    union select (created_at at time zone zone)::date, user_id from public.programs
    union select (created_at at time zone zone)::date, requester_id from public.friendships
    union select (created_at at time zone zone)::date, user_id from public.taps where name not like 'screen:%'),
  counted_acted as (select * from acted where u in (select id from people))
  select jsonb_build_object(
    'tz', zone,
    'left_out', (select count(*) from x),
    'totals', jsonb_build_object(
      'invited', (select count(*) from public.allowed_emails where lower(email) not in (select e from xe)),
      'signed_up', (select count(*) from people),
      'with_program', (select count(distinct user_id) from public.cycles where user_id in (select id from people)),
      'with_block', (select count(distinct user_id) from public.programs where user_id in (select id from people)),
      'loggers', (select count(distinct user_id) from public.logs where user_id in (select id from people)),
      'logs_done', (select count(*) from public.logs where done and user_id in (select id from people)),
      'logs_skipped', (select count(*) from public.logs where not done and user_id in (select id from people)),
      'weeks_finished', (select count(*) from public.week_reviews r join public.programs p on p.id = r.program_id
                          where r.accepted_at is not null and p.user_id in (select id from people)),
      'friends_with_you', (select count(*) from public.friendships where accepted
                            and (requester_id in (select user_id from public.founder) or addressee_id in (select user_id from public.founder))),
      'friendships', (select count(*) from public.friendships where accepted
                       and requester_id in (select id from people) and addressee_id in (select id from people)),
      'fist_bumps', (select count(*) from public.fist_bumps where user_id in (select id from people)),
      'comments', (select count(*) from public.comments where author_id in (select id from people)),
      'achievements', (select count(*) from public.achievements where user_id in (select id from people)),
      'messages', (select count(*) from public.messages where user_id in (select id from people)),
      'reports', (select count(*) from public.problem_reports where user_id in (select id from people)),
      'active_today', (select count(distinct u) from opened where d = today),
      'active_7d', (select count(distinct u) from opened where d > today - 7)),
    'days', (select jsonb_agg(jsonb_build_object(
        'day', d,
        'opened', (select count(distinct u) from opened o where o.d = s.d),
        'acted', (select count(distinct u) from counted_acted a where a.d = s.d),
        'logs', (select count(*) from public.logs l where l.user_id in (select id from people) and (l.logged_at at time zone zone)::date = s.d),
        'signups', (select count(*) from people p where (p.created_at at time zone zone)::date = s.d)) order by d)
      from (select generate_series(today - (n - 1), today, interval '1 day')::date as d) s),
    'taps', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'taps', taps, 'people', people, 'taps_7d', taps_7d) order by taps desc, name)
      from (select t.name, count(*) as taps, count(distinct t.user_id) as people,
                   count(*) filter (where (t.created_at at time zone zone)::date > today - 7) as taps_7d
              from public.taps t where t.user_id in (select id from people) group by t.name) g), '[]'::jsonb)
  ) into result;
  return result;
end $$;
revoke execute on function public.owner_numbers(text, int) from public, anon;
grant execute on function public.owner_numbers(text, int) to authenticated;
