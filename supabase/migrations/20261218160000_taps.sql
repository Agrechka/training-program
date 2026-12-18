-- Taps on chosen buttons, and screens opened (decision 2026-12-18-count-taps.md): one row per tap, who, which
-- and when, to count how the app is used; the owner's own accounts are left out when counting. The names are a
-- fixed list (the app's `TapName` in app/src/lib/taps.ts), and a screen is only its name, never an id in its
-- address. Nobody reads taps through the app: no select policy; the owner's figures come from a read-only query on
-- the database. In the person's download, and gone with the account (profiles cascade).
create table public.taps (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (name in ('support', 'auto_plan', 'undo', 'move_card', 'download_data', 'info_block', 'info_start_date')
                            or name ~ '^screen:[a-z]{1,20}$'),
  created_at timestamptz not null default now()
);
create index taps_user on public.taps (user_id);
create index taps_name on public.taps (name, created_at);
alter table public.taps enable row level security;
create policy "my own taps" on public.taps for insert to authenticated with check (user_id = auth.uid());
revoke all on public.taps from anon;
revoke update, delete, truncate on public.taps from authenticated;

-- My taps are in my download ("Download my data"), like everything else about me.
alter function public.my_data() rename to my_data_before_taps;
create function public.my_data() returns jsonb
language sql stable security definer set search_path = '' as $$
  select public.my_data_before_taps() || jsonb_build_object(
    'taps', coalesce((select jsonb_agg(jsonb_build_object('name', t.name, 'at', t.created_at) order by t.created_at) from public.taps t where t.user_id = auth.uid()), '[]'::jsonb))
$$;
revoke execute on function public.my_data() from public, anon;
grant execute on function public.my_data() to authenticated;
