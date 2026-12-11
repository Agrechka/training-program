-- Themes: rename endurance → power_endurance; add performance.
alter table public.programs drop constraint programs_theme_check;
alter table public.plan_blocks drop constraint plan_blocks_theme_check;
update public.programs set theme = 'power_endurance' where theme = 'endurance';
update public.plan_blocks set theme = 'power_endurance' where theme = 'endurance';
alter table public.programs add constraint programs_theme_check
  check (theme in ('general', 'strength', 'power', 'power_endurance', 'performance'));
alter table public.plan_blocks add constraint plan_blocks_theme_check
  check (theme in ('general', 'strength', 'power', 'power_endurance', 'performance'));
