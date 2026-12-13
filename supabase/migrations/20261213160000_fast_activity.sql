-- Activity, fast for someone with hundreds of friends: takes each friend's latest entries from an
-- index instead of checking the privacy of every log in the app. Runs past row-level security, so it
-- only ever looks at accepted friends (who may see each other) and leaves out blocked people.
create index achievements_user on public.achievements (user_id, created_at desc);

create function public.activity(n int default 60) returns setof public.feed
language sql stable security definer set search_path = '' as $$
  with circle as materialized (
    select case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end as id
      from public.friendships f where f.accepted and auth.uid() in (f.requester_id, f.addressee_id)
  ), friends as materialized (
    select id from circle where not public.blocked_between(id, auth.uid())
  ), latest as materialized (
    select x.id, x.at from friends c cross join lateral (
      (select l.id, l.logged_at as at from public.logs l where l.user_id = c.id and l.done order by l.logged_at desc limit least(n, 100))
      union all
      (select a.id, a.created_at from public.achievements a where a.user_id = c.id order by a.created_at desc limit least(n, 100))
    ) x order by x.at desc limit least(n, 100)
  )
  select f.* from public.feed f where f.id = any(array(select id from latest)) order by f.at desc
$$;
revoke execute on function public.activity(int) from public, anon;
grant execute on function public.activity(int) to authenticated;
