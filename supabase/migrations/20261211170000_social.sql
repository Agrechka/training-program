-- Social: public profiles are visible to every signed-in user (invite-only app),
-- comments on logs and achievements. Private profiles: nobody else sees or comments.
-- Weekly reviews stay owner-only (their policy doesn't use can_view).

create or replace function public.can_view(owner uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (
    owner = auth.uid()
    or exists (select 1 from public.profiles p where p.id = owner and p.visibility = 'public'))
$$;

create function public.log_owner(lid uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select user_id from public.logs where id = lid
$$;

create function public.achievement_owner(aid uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select user_id from public.achievements where id = aid
$$;

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- Snapshot so a private commenter's profile stays hidden.
  author_name text not null default '',
  log_id uuid references public.logs (id) on delete cascade,
  achievement_id uuid references public.achievements (id) on delete cascade,
  body text not null check (length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default now(),
  check ((log_id is null) <> (achievement_id is null))
);
create index comments_log on public.comments (log_id);
create index comments_achievement on public.comments (achievement_id);

create function public.comments_fill() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.author_id := auth.uid();
  select coalesce(nullif(display_name, ''), 'Climber') into new.author_name
    from public.profiles where id = new.author_id;
  new.created_at := now();
  return new;
end $$;
create trigger comments_fill before insert on public.comments
  for each row execute function public.comments_fill();

create function public.comment_target_owner(c public.comments) returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce(public.log_owner(c.log_id), public.achievement_owner(c.achievement_id))
$$;

alter table public.comments enable row level security;

create policy comments_read on public.comments for select to authenticated
  using (public.can_view(public.comment_target_owner(comments)));
create policy comments_insert on public.comments for insert to authenticated
  with check (author_id = auth.uid() and public.can_view(public.comment_target_owner(comments)));
-- The author or the owner of the commented item can delete.
create policy comments_delete on public.comments for delete to authenticated
  using (author_id = auth.uid() or public.comment_target_owner(comments) = auth.uid());

grant select, insert, delete on public.comments to authenticated;
revoke all on public.comments from anon;

revoke execute on function public.log_owner(uuid), public.achievement_owner(uuid),
  public.comment_target_owner(public.comments) from public, anon;
grant execute on function public.log_owner(uuid), public.achievement_owner(uuid),
  public.comment_target_owner(public.comments) to authenticated;

-- Feed: recent done logs and achievements of visible users, newest first.
create view public.feed with (security_invoker = true) as
  select 'log'::text as kind, l.id, l.user_id, pr.display_name, l.logged_at as at,
         e.name as title, w.type, l.rpe, l.note,
         l.actual_sets, l.actual_reps, l.actual_seconds, l.actual_added_kg, l.actual_edge_mm,
         l.actual_minutes, l.actual_on_s, l.actual_off_s, l.actual_reps_per_set,
         w.target_sets, w.target_reps, w.target_seconds, w.target_added_kg, w.target_edge_mm,
         w.target_minutes, w.target_on_s, w.target_off_s, w.target_reps_per_set,
         null::text as grade, null::text as style, null::text as discipline
    from public.logs l
    join public.week_items w on w.id = l.week_item_id
    join public.exercises e on e.id = l.exercise_id
    join public.profiles pr on pr.id = l.user_id
   where l.done
  union all
  select 'achievement', a.id, a.user_id, pr.display_name, a.created_at,
         a.name, null, null, a.note,
         null, null, null, null, null, null, null, null, null,
         null, null, null, null, null, null, null, null, null,
         a.grade, a.style, a.discipline
    from public.achievements a
    join public.profiles pr on pr.id = a.user_id;

grant select on public.feed to authenticated;
revoke all on public.feed from anon;

-- New accounts don't expose part of their email as a name; people set one in Profile.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name) values (new.id, null);
  return new;
end $$;
