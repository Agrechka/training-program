-- Finding climbers, on Friends → "Find climbers". One box, page by page (the app asks 20 at a time):
-- - empty: public profiles with a name, A–Z. "Public" already means "everyone in the app" sees the training.
-- - a whole email address (any case): that one person, without showing the address (as search_people).
-- - letters: anyone with a name, public or private, whose name starts with them, then whose other words do
--   ("m": "Maya", then "Anna Martin"). Private profiles show only their name and that they are private.
-- Never me or anyone blocked either way. Only names, the relation and public or not, as search_people.
-- search_people stays for the old app during a publish.
create function public.find_people(q text default '', skip int default 0, n int default 20)
returns table (id uuid, name text, relation text, public boolean)
language sql stable security definer set search_path = '' as $$
  with s as (select lower(btrim(coalesce(q, ''))) as q),
  hits as (
    select p.id, btrim(p.display_name) as name, p.visibility = 'public' as public,
           case when s.q = '' then 0
                when s.q like '%@%' then 0
                when starts_with(lower(btrim(p.display_name)), s.q) then 0
                else 1 end as rank
      from public.profiles p, s
     where auth.uid() is not null and p.id <> auth.uid()
       and nullif(btrim(p.display_name), '') is not null
       and not public.blocked_between(p.id, auth.uid())
       and case when s.q = '' then p.visibility = 'public'
                when s.q like '%@%' then exists (select 1 from auth.users u where u.id = p.id and lower(u.email) = s.q)
                else starts_with(lower(btrim(p.display_name)), s.q)
                  or exists (select 1 from regexp_split_to_table(lower(btrim(p.display_name)), '\s+') w where starts_with(w, s.q)) end
  )
  select h.id, h.name, public.relation_to(h.id), h.public from hits h
   order by h.rank, lower(h.name), h.id
   limit least(greatest(n, 1), 50) offset greatest(skip, 0)
$$;
revoke execute on function public.find_people(text, int, int) from public, anon;
grant execute on function public.find_people(text, int, int) to authenticated;
