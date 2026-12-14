-- Fist bumps on training and achievements, and "Stokes": the fist bumps and comments I got, in one
-- place, with how many are new (the red dot).
create table public.fist_bumps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  week_item_id uuid references public.week_items (id) on delete cascade,
  achievement_id uuid references public.achievements (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint fist_bumps_one_target check ((week_item_id is null) <> (achievement_id is null)),
  -- Once per person. These also find the bumps of one thing.
  unique (week_item_id, user_id),
  unique (achievement_id, user_id)
);
create index fist_bumps_user on public.fist_bumps (user_id);
alter table public.fist_bumps enable row level security;
create function public.bump_target_owner(item uuid, send uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select p.user_id from public.week_items w join public.programs p on p.id = w.program_id where w.id = item),
    (select a.user_id from public.achievements a where a.id = send))
$$;
-- The table itself shows only my own; fist_bumps_on() and fist_bumps_by() show everyone's.
create policy fist_bumps_read on public.fist_bumps for select to authenticated using (user_id = auth.uid());
create policy fist_bumps_insert on public.fist_bumps for insert to authenticated
  with check (user_id = auth.uid() and public.bump_target_owner(week_item_id, achievement_id) <> auth.uid()
    and public.can_view(public.bump_target_owner(week_item_id, achievement_id)));
create policy fist_bumps_delete on public.fist_bumps for delete to authenticated using (user_id = auth.uid());
revoke all on public.fist_bumps from anon, authenticated;
-- Not the time or the person: the server fills those in.
grant select, delete, insert (week_item_id, achievement_id) on public.fist_bumps to authenticated;

-- How many fist bumps each of these got, where I may see the training, whether one is mine, and the
-- last two others who gave one. Never all the names: there can be hundreds.
-- Same rule as for comments: names show, also of people with a private profile, but not of those I
-- blocked or who blocked me.
create function public.fist_bumps_on(items uuid[], sends uuid[])
returns table (target uuid, n int, mine boolean, latest jsonb)
language sql stable security definer set search_path = '' as $$
  with b as materialized (
    select f.* from public.fist_bumps f where f.week_item_id = any(items[1:200])
    union all
    select f.* from public.fist_bumps f where f.achievement_id = any(sends[1:200])
  ), seen as materialized (
    select t.item, t.send from (select distinct week_item_id as item, achievement_id as send from b) t
     where public.can_view(public.bump_target_owner(t.item, t.send))
  ), people as materialized (
    select x.user_id from (select distinct user_id from b) x where not public.blocked_between(x.user_id, auth.uid())
  ), ranked as (
    select coalesce(b.week_item_id, b.achievement_id) as target, b.user_id,
           row_number() over (partition by b.week_item_id, b.achievement_id
                              order by b.user_id = auth.uid(), b.created_at desc, b.user_id) as place
      from b join seen on seen.item is not distinct from b.week_item_id and seen.send is not distinct from b.achievement_id
      join people using (user_id)
  )
  select r.target, count(*)::int, bool_or(r.user_id = auth.uid()),
         coalesce(jsonb_agg(jsonb_build_object('user_id', r.user_id, 'name', coalesce(nullif(p.display_name, ''), 'Climber')) order by r.place)
                    filter (where r.place <= 2 and r.user_id <> auth.uid()), '[]')
    from ranked r left join public.profiles p on p.id = r.user_id and r.place <= 2
   group by r.target
$$;

-- Everyone who gave one on this thing, the latest first, a page at a time.
create function public.fist_bumps_by(item uuid, send uuid, skip int default 0, n int default 50)
returns table (user_id uuid, name text)
language sql stable security definer set search_path = '' as $$
  select b.user_id, coalesce(nullif(p.display_name, ''), 'Climber')
    from public.fist_bumps b join public.profiles p on p.id = b.user_id
   where (b.week_item_id = item or b.achievement_id = send)
     and (item is null) <> (send is null)
     and public.can_view(public.bump_target_owner(item, send))
     and not public.blocked_between(b.user_id, auth.uid())
   order by b.created_at desc, b.user_id
   limit least(greatest(n, 1), 100) offset greatest(skip, 0)
$$;

-- Blocking also removes their fist bumps on my things, like their comments.
create or replace function public.block_person(other uuid) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform public.lock_pair(other);
  insert into public.user_blocks (blocker_id, blocked_id) values (auth.uid(), other) on conflict do nothing;
  perform public.remove_friend(other);
  delete from public.comments c where c.author_id = other and public.comment_target_owner(c) = auth.uid();
  delete from public.fist_bumps b where b.user_id = other and public.bump_target_owner(b.week_item_id, b.achievement_id) = auth.uid();
  return 'blocked';
end $$;

-- When I last looked. In its own table: friends can read my profile, but not this.
create table public.stokes_seen (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  at timestamptz not null
);
alter table public.stokes_seen enable row level security;
create policy stokes_seen_own on public.stokes_seen for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.stokes_seen from anon, authenticated;
grant select, insert, update on public.stokes_seen to authenticated;
-- Comments from before this existed don't count as new.
insert into public.stokes_seen (user_id, at) select id, now() from public.profiles;

-- What other people left on my things. Runs past row-level security to stay fast after years of
-- it, so it only looks at what is mine and leaves out blocked people. Not for the app itself.
create function public.stokes_for_me()
returns table (created_at timestamptz, week_item_id uuid, achievement_id uuid, is_new boolean)
language sql stable security definer set search_path = '' as $$
  with items as materialized (
    select w.id from public.programs p join public.week_items w on w.program_id = p.id where p.user_id = auth.uid()
  ), sends as materialized (
    select a.id from public.achievements a where a.user_id = auth.uid()
  ), mine as materialized (
    select c.created_at, c.week_item_id, c.achievement_id, c.author_id as who from items join public.comments c on c.week_item_id = items.id
    union all
    select c.created_at, c.week_item_id, c.achievement_id, c.author_id from sends join public.comments c on c.achievement_id = sends.id
    union all
    select b.created_at, b.week_item_id, b.achievement_id, b.user_id from items join public.fist_bumps b on b.week_item_id = items.id
    union all
    select b.created_at, b.week_item_id, b.achievement_id, b.user_id from sends join public.fist_bumps b on b.achievement_id = sends.id
  ), people as materialized (
    select x.who from (select distinct who from mine) x where x.who <> auth.uid() and not public.blocked_between(x.who, auth.uid())
  )
  select m.created_at, m.week_item_id, m.achievement_id,
         m.created_at > coalesce((select s.at from public.stokes_seen s where s.user_id = auth.uid()), '-infinity')
    from mine m join people using (who)
$$;

create function public.new_stokes() returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.stokes_for_me() where is_new
$$;

-- One row for each thing that got any, the latest first: so those with new ones come first.
create function public.stokes(skip int default 0, n int default 20)
returns table (week_item_id uuid, achievement_id uuid, at timestamptz, new int, title text,
               type text, movement_key text, grip text, discipline text, icon text, focus text[],
               program_id uuid, theme text, weeks int, week_no int)
language sql stable security definer set search_path = '' as $$
  with latest as materialized (
    select m.week_item_id, m.achievement_id, max(m.created_at) as at, (count(*) filter (where m.is_new))::int as new
      from public.stokes_for_me() m group by 1, 2
     order by 3 desc, 1, 2 limit least(greatest(n, 1), 100) offset greatest(skip, 0)
  )
  select x.week_item_id, x.achievement_id, x.at, x.new, coalesce(e.name, a.name),
         w.type, e.movement_key, e.grip, e.discipline, l.icon, l.focus, p.id, p.theme, p.weeks, w.week_no
    from latest x
    left join public.week_items w on w.id = x.week_item_id
    left join public.exercises e on e.id = w.exercise_id
    left join public.exercise_library l on l.id = e.library_id
    left join public.programs p on p.id = w.program_id
    left join public.achievements a on a.id = x.achievement_id
   order by x.at desc, x.week_item_id, x.achievement_id
$$;

-- `upto`: the newest one shown, so one that arrives meanwhile stays new. Never goes back.
create function public.mark_stokes_seen(upto timestamptz) returns void
language sql set search_path = '' as $$
  insert into public.stokes_seen as s (user_id, at) values (auth.uid(), least(upto, now()))
  on conflict (user_id) do update set at = greatest(s.at, excluded.at)
$$;

-- "Download my data" gets the fist bumps too.
alter function public.my_data() rename to my_data_before_bumps;
create function public.my_data() returns jsonb
language sql stable security definer set search_path = '' as $$
  select public.my_data_before_bumps() || jsonb_build_object(
    'fist_bumps_i_gave', (select coalesce(jsonb_agg(to_jsonb(b) - 'user_id' order by b.created_at), '[]') from public.fist_bumps b where b.user_id = auth.uid()),
    'fist_bumps_on_my_training', (select coalesce(jsonb_agg(jsonb_build_object('from', coalesce(p.display_name, 'Climber'),
        'created_at', b.created_at, 'week_item_id', b.week_item_id, 'achievement_id', b.achievement_id) order by b.created_at), '[]')
      from public.fist_bumps b join public.profiles p on p.id = b.user_id
     where b.week_item_id in (select w.id from public.week_items w join public.programs g on g.id = w.program_id where g.user_id = auth.uid())
        or b.achievement_id in (select a.id from public.achievements a where a.user_id = auth.uid())))
$$;

revoke execute on function public.bump_target_owner(uuid, uuid), public.fist_bumps_on(uuid[], uuid[]), public.fist_bumps_by(uuid, uuid, int, int), public.stokes_for_me(),
  public.new_stokes(), public.stokes(int, int), public.mark_stokes_seen(timestamptz), public.my_data(), public.my_data_before_bumps()
  from public, anon, authenticated;
grant execute on function public.bump_target_owner(uuid, uuid), public.fist_bumps_on(uuid[], uuid[]), public.fist_bumps_by(uuid, uuid, int, int), public.new_stokes(),
  public.stokes(int, int), public.mark_stokes_seen(timestamptz), public.my_data() to authenticated;
