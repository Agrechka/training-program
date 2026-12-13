-- The founder is suggested as a first friend instead of being added: nobody's training is shown to
-- anyone they didn't choose. Friendships that already exist stay.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name) values (new.id, null);
  return new;
end $$;

drop trigger founder_befriend on public.founder;
drop function public.founder_befriend();

-- An app that isn't updated yet asks for needs_welcome() and would say they are already friends.
drop function public.needs_welcome();

-- The founder, when I can still ask them.
create function public.suggested_friend()
returns table (id uuid, name text, relation text)
language sql stable security definer set search_path = '' as $$
  select p.id, coalesce(nullif(p.display_name, ''), 'Climber'), 'none'
    from public.founder f join public.profiles p on p.id = f.user_id
   where p.id <> auth.uid() and public.relation_to(p.id) = 'none' and not public.blocked_between(p.id, auth.uid())
$$;
revoke execute on function public.suggested_friend() from public, anon;
grant execute on function public.suggested_friend() to authenticated;
