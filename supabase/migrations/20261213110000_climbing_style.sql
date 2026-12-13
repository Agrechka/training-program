-- What the block was built for, so the next one starts from the same choice.
alter table public.programs add column climbing text check (climbing in ('bouldering', 'sport', 'both'));
