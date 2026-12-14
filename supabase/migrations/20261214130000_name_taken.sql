-- Says while typing whether someone else has this name. Same rule as the unique index, which still
-- decides when saving.
create function public.name_taken(name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p
    where public.name_key(p.display_name) = public.name_key(name_taken.name) and p.id <> auth.uid())
$$;
revoke execute on function public.name_taken(text) from public, anon;
grant execute on function public.name_taken(text) to authenticated;
