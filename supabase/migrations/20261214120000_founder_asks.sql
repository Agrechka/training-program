-- The founder asks every new person to be friends. They accept or decline; until then, and if they
-- decline, nothing is shared either way. Declining is final: the request isn't sent again.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name) values (new.id, null);
  insert into public.friendships (requester_id, addressee_id)
    select user_id, new.id from public.founder where user_id <> new.id;
  return new;
end $$;

-- The founder, while their request waits for my answer. (Same name as before, so an app that isn't
-- updated yet keeps working.)
create or replace function public.suggested_friend()
returns table (id uuid, name text, relation text)
language sql stable security definer set search_path = '' as $$
  select p.id, coalesce(nullif(p.display_name, ''), 'Climber'), 'asks_me'
    from public.founder f join public.profiles p on p.id = f.user_id
   where public.relation_to(p.id) = 'asks_me'
$$;
