-- Find a climber by name, or by their whole email address. Only an exact address finds someone (any case,
-- spaces around ignored), so nobody can guess addresses letter by letter, and the address is never shown.
create or replace function public.search_people(q text)
returns table (id uuid, name text, relation text)
language sql stable security definer set search_path = '' as $$
  with s as (select lower(trim(q)) as q)
  select p.id, coalesce(nullif(trim(p.display_name), ''), 'A climber without a name yet'), public.relation_to(p.id)
    from public.profiles p, s
   where auth.uid() is not null and p.id <> auth.uid()
     and length(s.q) >= 2
     and (position(s.q in lower(p.display_name)) > 0
          or (s.q like '%@%' and exists (select 1 from auth.users u where u.id = p.id and lower(u.email) = s.q)))
     and not public.blocked_between(p.id, auth.uid())
   order by position(s.q in lower(coalesce(p.display_name, ''))) = 0, position(s.q in lower(coalesce(p.display_name, ''))), p.display_name, p.id
   limit 20
$$;
