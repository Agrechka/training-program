-- Friends and blocking.
--   Public profile:  everyone signed in can see it, except people who are blocked.
--   Private profile: only accepted friends can see it.
--   A block works both ways (neither sees the other), ends the friendship, and deletes the blocked
--   person's comments from the blocker's profile.
-- Clients change friendships and blocks only through the functions below.

create table public.friendships (
  requester_id uuid not null references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  accepted boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (requester_id, addressee_id),
  check (requester_id <> addressee_id)
);
-- One row per pair, whoever asked.
create unique index friendships_pair on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index friendships_addressee on public.friendships (addressee_id);

create table public.user_blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index user_blocks_blocked on public.user_blocks (blocked_id);

-- The account that starts as everyone's friend. Set by hand in the database (see supabase/README.md).
create table public.founder (
  user_id uuid primary key references public.profiles (id) on delete cascade
);

alter table public.friendships enable row level security;
alter table public.user_blocks enable row level security; -- no policies: nobody can look up who blocked them
alter table public.founder enable row level security;
revoke all on public.friendships, public.user_blocks, public.founder from anon, authenticated;
create policy friendships_read on public.friendships for select to authenticated
  using (auth.uid() in (requester_id, addressee_id));
grant select on public.friendships to authenticated;

-- ---------------------------------------------------------------- who sees what
create function public.are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.friendships f where f.accepted
    and ((f.requester_id = a and f.addressee_id = b) or (f.requester_id = b and f.addressee_id = a)))
$$;
create function public.blocked_between(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_blocks k
    where (k.blocker_id = a and k.blocked_id = b) or (k.blocker_id = b and k.blocked_id = a))
$$;

-- Every read policy uses this one: training, notes, achievements, exercises, photos, comments.
create or replace function public.can_view(owner uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (
    owner = auth.uid()
    or (not public.blocked_between(owner, auth.uid())
        and (public.are_friends(owner, auth.uid())
             or exists (select 1 from public.profiles p where p.id = owner and p.visibility = 'public'))))
$$;

-- On other people's profiles too, I don't see comments by someone I blocked, nor they mine.
create function public.can_read_author(author uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select not public.blocked_between(author, auth.uid())
$$;
drop policy comments_read on public.comments;
create policy comments_read on public.comments for select to authenticated
  using (public.can_view(public.comment_target_owner(comments)) and public.can_read_author(author_id));
create index comments_author on public.comments (author_id);

-- Pauses can hold an injury: for their owner only.
drop policy pauses_read on public.pauses;

-- Activity: friends only, even when other profiles are public.
create or replace view public.feed with (security_invoker = true) as
  with circle as (
    select case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end as id
      from public.friendships f where f.accepted and auth.uid() in (f.requester_id, f.addressee_id)
    union select auth.uid()
  )
  select 'log'::text as kind, l.id, l.user_id, pr.display_name, l.logged_at as at,
         e.name as title, w.type, l.rpe, l.note,
         l.actual_sets, l.actual_reps, l.actual_seconds, l.actual_added_kg, l.actual_edge_mm,
         l.actual_minutes, l.actual_on_s, l.actual_off_s, l.actual_reps_per_set,
         w.target_sets, w.target_reps, w.target_seconds, w.target_added_kg, w.target_edge_mm,
         w.target_minutes, w.target_on_s, w.target_off_s, w.target_reps_per_set,
         null::text as grade, null::text as style, e.discipline,
         e.movement_key, lib.icon, lib.color, l.week_item_id
    from public.logs l
    join public.week_items w on w.id = l.week_item_id
    join public.exercises e on e.id = l.exercise_id
    join public.profiles pr on pr.id = l.user_id
    left join public.exercise_library lib on lib.id = e.library_id
   where l.done and l.user_id in (select id from circle)
  union all
  select 'achievement', a.id, a.user_id, pr.display_name, a.created_at,
         a.name, null, null, a.note,
         null, null, null, null, null, null, null, null, null,
         null, null, null, null, null, null, null, null, null,
         a.grade, a.style, a.discipline,
         null, null, null, null
    from public.achievements a
    join public.profiles pr on pr.id = a.user_id
   where a.user_id in (select id from circle);

-- ---------------------------------------------------------------- everyone starts with the founder
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name) values (new.id, null);
  insert into public.friendships (requester_id, addressee_id, accepted)
    select user_id, new.id, true from public.founder where user_id <> new.id;
  return new;
end $$;

-- Naming the founder also befriends everyone who is already here. Later removals are never undone.
create function public.founder_befriend() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.friendships (requester_id, addressee_id, accepted)
    select new.user_id, p.id, true from public.profiles p
     where p.id <> new.user_id and not public.blocked_between(p.id, new.user_id)
  on conflict do nothing;
  return new;
end $$;
create trigger founder_befriend after insert on public.founder
  for each row execute function public.founder_befriend();

-- ---------------------------------------------------------------- people
-- How someone relates to me.
create function public.relation_to(other uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when other = auth.uid() then 'me'
    when exists (select 1 from public.user_blocks where blocker_id = auth.uid() and blocked_id = other) then 'blocked'
    else coalesce((select case when f.accepted then 'friend' when f.requester_id = auth.uid() then 'asked' else 'asks_me' end
      from public.friendships f
      where (f.requester_id = auth.uid() and f.addressee_id = other) or (f.requester_id = other and f.addressee_id = auth.uid())), 'none')
  end
$$;

-- Names are findable even on private profiles, or nobody could ask them. Nothing else is shown.
-- Anyone who blocked me doesn't exist for me.
create function public.search_people(q text)
returns table (id uuid, name text, relation text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.display_name, public.relation_to(p.id)
    from public.profiles p
   where auth.uid() is not null and p.id <> auth.uid()
     and length(trim(q)) >= 2 and position(lower(trim(q)) in lower(p.display_name)) > 0
     and not public.blocked_between(p.id, auth.uid())
   order by position(lower(trim(q)) in lower(p.display_name)), p.display_name, p.id
   limit 20
$$;

-- My friends, requests both ways, and who I blocked.
create function public.my_people()
returns table (id uuid, name text, relation text)
language sql stable security definer set search_path = '' as $$
  select p.id, coalesce(nullif(p.display_name, ''), 'Climber'), public.relation_to(p.id)
    from public.profiles p
   where p.id in (
     select case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end
       from public.friendships f where auth.uid() in (f.requester_id, f.addressee_id)
     union select blocked_id from public.user_blocks where blocker_id = auth.uid())
   order by 2, 1
$$;

create function public.person(uid uuid)
returns table (id uuid, name text, relation text, visible boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, coalesce(nullif(p.display_name, ''), 'Climber'), public.relation_to(p.id), public.can_view(p.id)
    from public.profiles p
   where p.id = uid and auth.uid() is not null
     and not exists (select 1 from public.user_blocks where blocker_id = uid and blocked_id = auth.uid())
$$;

-- One change at a time for each pair, so a request can't slip in during a block.
create function public.lock_pair(other uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  perform pg_advisory_xact_lock(hashtextextended(least(auth.uid(), other)::text || greatest(auth.uid(), other)::text, 0));
end $$;

-- Asks, or accepts when they already asked me. Returns the new relation.
create function public.ask_friend(other uuid) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform public.lock_pair(other);
  if other = auth.uid() or public.blocked_between(other, auth.uid())
     or not exists (select 1 from public.profiles where id = other) then
    raise exception 'You can’t add this person.';
  end if;
  if not exists (select 1 from public.profiles where id = auth.uid() and trim(display_name) <> '') then
    raise exception 'Add your name in your profile first, so they know who is asking.';
  end if;
  update public.friendships set accepted = true where requester_id = other and addressee_id = auth.uid();
  if not found then
    insert into public.friendships (requester_id, addressee_id) values (auth.uid(), other) on conflict do nothing;
  end if;
  return public.relation_to(other);
end $$;

-- Only the person who was asked can accept.
create function public.accept_friend(other uuid) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform public.lock_pair(other);
  update public.friendships set accepted = true where requester_id = other and addressee_id = auth.uid();
  if not found then raise exception 'This request was withdrawn.'; end if;
  return 'friend';
end $$;

-- Removes a friend, declines a request, or takes mine back.
create function public.remove_friend(other uuid) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform public.lock_pair(other);
  delete from public.friendships
   where (requester_id = auth.uid() and addressee_id = other) or (requester_id = other and addressee_id = auth.uid());
  return public.relation_to(other);
end $$;

create function public.block_person(other uuid) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform public.lock_pair(other);
  insert into public.user_blocks (blocker_id, blocked_id) values (auth.uid(), other) on conflict do nothing;
  perform public.remove_friend(other);
  delete from public.comments c where c.author_id = other and public.comment_target_owner(c) = auth.uid();
  return 'blocked';
end $$;

-- Neither the friendship nor the deleted comments come back.
create function public.unblock_person(other uuid) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform public.lock_pair(other);
  delete from public.user_blocks where blocker_id = auth.uid() and blocked_id = other;
  return public.relation_to(other);
end $$;

revoke execute on function public.are_friends(uuid, uuid), public.blocked_between(uuid, uuid), public.lock_pair(uuid),
  public.relation_to(uuid), public.founder_befriend(), public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.can_read_author(uuid), public.search_people(text), public.my_people(), public.person(uuid),
  public.ask_friend(uuid), public.accept_friend(uuid), public.remove_friend(uuid), public.block_person(uuid),
  public.unblock_person(uuid) from public, anon;
grant execute on function public.can_read_author(uuid), public.search_people(text), public.my_people(), public.person(uuid),
  public.ask_friend(uuid), public.accept_friend(uuid), public.remove_friend(uuid), public.block_person(uuid),
  public.unblock_person(uuid) to authenticated;
