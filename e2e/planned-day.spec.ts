import { expect, test } from '@playwright/test';
import { signUpWithBlock, sql } from './helpers.ts';

// A problem report (e3bbf859): the calendar showed an exercise on the day it was ticked, not the day it's planned for.
// The owner's rule (2026-12-18): what is done is logged on its planned day, and follows it when it moves;
// a later day can't be done yet.
test('done on its planned day: the calendar follows the week plan', async ({ page }) => {
  const email = `planned-day+${Date.now()}${Math.random().toString(36).slice(2, 6)}@example.com`;
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.setFixedTime(new Date('2026-12-17T10:00')); // a Thursday
  await signUpWithBlock(page, email, 'Goal');
  const P = `(select p.id from public.programs p join auth.users u on u.id = p.user_id where u.email = '${email}')`;
  sql(`update public.programs set start_date = '2026-12-14' where id = ${P}`); // the week started on Monday
  // Running, twice a week: on Tuesday and on Saturday.
  sql(`update public.week_items w set day = case w.session_no when 1 then 2 else 6 end, day_order = 0
    from public.exercises e where e.id = w.exercise_id and e.name = 'Running' and w.program_id = ${P}`);
  await page.reload();
  const day = (name: string) => page.getByRole('group', { name, exact: true });
  const synced = () => expect(page.getByText(/waiting to sync/)).toHaveCount(0);
  const logged = () => sql(`select string_agg(w.day || ':' || to_char(l.logged_at at time zone 'UTC', 'YYYY-MM-DD'), ',' order by w.session_no)
    from public.logs l join public.week_items w on w.id = l.week_item_id join public.exercises e on e.id = w.exercise_id
    where w.program_id = ${P} and e.name = 'Running'`);

  // Ticked on Thursday, Tuesday's run is logged on Tuesday.
  const tuesday = day('Tuesday').locator('.card', { hasText: 'Running' });
  await tuesday.getByRole('button', { name: 'Mark Running done' }).click();
  await expect(tuesday.locator('.rpe')).toHaveText('Done');
  await synced();
  expect(logged()).toBe('2:2026-12-15');

  // Saturday's can't be done yet: it says so, and nothing is logged.
  const saturday = day('Saturday').locator('.card', { hasText: 'Running' });
  await saturday.getByRole('button', { name: 'Mark Running done' }).click();
  const notYet = saturday.getByText('Not yet: planned for Saturday');
  await expect(notYet).toBeVisible();
  await page.waitForTimeout(300); // faded in
  await saturday.screenshot({ path: 'test-results/planned-day-not-yet.png' });
  // Opened, an RPE doesn't log it either.
  await saturday.locator('button.body').click();
  await saturday.getByRole('button', { name: 'RPE 5', exact: true }).click();
  await expect(saturday.getByText('Not yet: planned for Saturday')).toBeVisible();
  await page.waitForTimeout(1000);
  expect(logged()).toBe('2:2026-12-15');
  // A planned exercise takes its day from the plan: no date to pick.
  await saturday.getByRole('button', { name: 'Numbers & note' }).click();
  await expect(saturday.getByLabel('Day', { exact: true })).toHaveCount(0);
  await saturday.locator('button.body').click(); // closed

  // Moved to Wednesday, the done run is logged on Wednesday.
  await page.getByRole('button', { name: 'Move Running' }).first().click();
  const squares = page.getByRole('group', { name: 'Move Running to' });
  await squares.getByRole('button', { name: 'Wednesday' }).click();
  await expect(day('Wednesday').locator('.card', { hasText: 'Running' })).toBeVisible();
  await synced();
  await expect.poll(logged).toBe('3:2026-12-16');

  // Not to Friday: that day hasn't come. It stays on Wednesday.
  await day('Wednesday').getByRole('button', { name: 'Move Running' }).click();
  await squares.getByRole('button', { name: 'Friday' }).click();
  await expect(page.getByText('Not yet: Friday hasn’t come')).toBeVisible();
  await page.waitForTimeout(400); // the squares gone
  await page.screenshot({ path: 'test-results/planned-day-move-later.png' });
  await expect(day('Wednesday').locator('.card', { hasText: 'Running' })).toBeVisible();
  expect(logged()).toBe('3:2026-12-16');

  // Undone, the move takes its date back too.
  await page.getByRole('button', { name: 'Move Running' }).first().click(); // Wednesday's
  await squares.getByRole('button', { name: 'Tuesday' }).click();
  await expect.poll(logged).toBe('2:2026-12-15');
  await page.getByRole('status').getByRole('button', { name: 'Undo' }).click();
  await expect.poll(logged).toBe('3:2026-12-16');

  // Not planned: it keeps its date, and the date can be picked again.
  await day('Wednesday').getByRole('button', { name: 'Move Running' }).click();
  await squares.getByRole('button', { name: 'Not planned' }).click();
  await expect(day('Not planned').locator('.card', { hasText: 'Running' })).toBeVisible();
  await synced();
  await page.waitForTimeout(500);
  expect(sql(`select to_char(l.logged_at at time zone 'UTC', 'YYYY-MM-DD') from public.logs l join public.week_items w on w.id = l.week_item_id where w.program_id = ${P}`)).toBe('2026-12-16');
  const unplanned = day('Not planned').locator('.card', { hasText: 'Running' });
  await unplanned.locator('button.body').click();
  await unplanned.getByRole('button', { name: 'Numbers & note' }).click();
  await expect(unplanned.getByLabel('Day', { exact: true })).toHaveValue('2026-12-16');

  // The calendar shows it on its day.
  await unplanned.locator('button.body').click();
  await page.goto('/#/logbook');
  await expect(page.getByRole('button', { name: 'Wednesday 16 December, 1 logged' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Thursday 17 December', exact: true })).toBeVisible(); // nothing on the day it was ticked
  expect(errors).toEqual([]);
});

// Review of the fix: a week past its 7 days, an earlier done log on a later day, and a week not started yet.
test('done on its planned day: a long week, an earlier log, a week to come', async ({ page }) => {
  const email = `planned-day2+${Date.now()}${Math.random().toString(36).slice(2, 6)}@example.com`;
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.setFixedTime(new Date('2026-12-17T10:00')); // a Thursday
  await signUpWithBlock(page, email, 'Goal');
  const P = `(select p.id from public.programs p join auth.users u on u.id = p.user_id where u.email = '${email}')`;
  const running = `from public.exercises e where e.id = w.exercise_id and e.name = 'Running' and w.program_id = ${P}`;
  const logged = () => sql(`select string_agg(coalesce(w.day::text, '') || ':' || to_char(l.logged_at at time zone 'UTC', 'YYYY-MM-DD') || ':' || coalesce(l.rpe::text, '-'), ',' order by w.session_no)
    from public.logs l join public.week_items w on w.id = l.week_item_id join public.exercises e on e.id = w.exercise_id
    where w.program_id = ${P} and e.name = 'Running'`);
  const day = (name: string) => page.getByRole('group', { name, exact: true });
  const synced = () => expect(page.getByText(/waiting to sync/)).toHaveCount(0);

  // The week started 10 days ago (Monday 7) and is late: weeks are 7 days, so its Thursday is the 10th (decision 2026-12-18-weeks-of-seven-days).
  sql(`update public.programs set start_date = '2026-12-07' where id = ${P}`);
  sql(`update public.week_items w set day = case w.session_no when 1 then 4 else 6 end, day_order = 0 ${running}`);
  await page.reload();
  const thursday = day('Thursday').locator('.card', { hasText: 'Running' });
  await thursday.getByRole('button', { name: 'Mark Running done' }).click();
  await synced();
  await expect.poll(logged).toBe('4:2026-12-10:-');
  // Done last Tuesday (8 December): changing its RPE keeps its date; only a move changes it.
  sql(`update public.week_items w set day = 2 ${running} and w.session_no = 2`);
  sql(`insert into public.logs (week_item_id, exercise_id, user_id, done, logged_at)
    select w.id, w.exercise_id, p.user_id, true, '2026-12-08T11:00Z' from public.week_items w join public.programs p on p.id = w.program_id
    where w.program_id = ${P} and w.session_no = 2 and w.exercise_id = (select id from public.exercises where name = 'Running' and program_id = ${P})`);
  await page.reload();
  const tuesday = day('Tuesday').locator('.card', { hasText: 'Running' });
  await tuesday.locator('button.body').click();
  await tuesday.getByRole('button', { name: 'RPE 6', exact: true }).click();
  await synced();
  await expect.poll(logged).toBe('4:2026-12-10:-,2:2026-12-08:6');
  await tuesday.locator('button.body').click();
  sql(`update public.week_items w set day = 6 ${running} and w.session_no = 2`);

  // Ticked before this rule, Saturday's run was logged today. It stays editable, on its own date.
  sql(`update public.programs set start_date = '2026-12-14' where id = ${P}`);
  sql(`delete from public.logs l using public.week_items w where w.id = l.week_item_id and w.program_id = ${P}`);
  sql(`insert into public.logs (week_item_id, exercise_id, user_id, done, logged_at)
    select w.id, w.exercise_id, p.user_id, true, '2026-12-17T09:00Z' from public.week_items w join public.programs p on p.id = w.program_id
    where w.program_id = ${P} and w.day = 6 and w.exercise_id = (select id from public.exercises where name = 'Running' and program_id = ${P})`);
  await page.reload();
  const saturday = day('Saturday').locator('.card', { hasText: 'Running' });
  await expect(saturday.locator('.rpe')).toHaveText('Done');
  await saturday.locator('button.body').click();
  await saturday.getByRole('button', { name: 'RPE 6', exact: true }).click();
  await synced();
  await expect.poll(logged).toBe('6:2026-12-17:6');
  await expect(saturday.getByText(/Not yet/)).toHaveCount(0);
  await saturday.locator('button.body').click();

  // Not planned, its day can be picked, but only in this week (owner, 2026-12-18): from Monday 14.
  sql(`delete from public.logs l using public.week_items w where w.id = l.week_item_id and w.program_id = ${P}`);
  sql(`update public.week_items w set day = null, day_order = null ${running} and w.session_no = 1`);
  await page.reload();
  const loose = day('Not planned').locator('.card', { hasText: 'Running' });
  await loose.locator('button.body').click();
  await loose.getByRole('button', { name: 'RPE 5', exact: true }).click();
  await synced();
  await expect.poll(logged).toBe(':2026-12-17:5');
  await loose.getByRole('button', { name: 'Numbers & note' }).click();
  const picker = loose.getByLabel('Day', { exact: true });
  await expect(picker).toHaveAttribute('min', '2026-12-14');
  await picker.fill('2026-12-09'); // typed: the picker itself doesn't offer it
  await expect(loose.getByText('Pick a day from Monday 14 December')).toBeVisible();
  await loose.screenshot({ path: 'test-results/planned-day-too-early.png' });
  await page.waitForTimeout(1200);
  expect(logged()).toBe(':2026-12-17:5'); // not saved
  await picker.fill('2026-12-15');
  await expect(loose.getByText('Pick a day from Monday 14 December')).toHaveCount(0);
  await synced();
  await expect.poll(logged).toBe(':2026-12-15:5');
  await loose.locator('button.body').click();

  // A block that starts next Monday: it can be planned, nothing ticked or skipped before its day 1.
  sql(`delete from public.logs l using public.week_items w where w.id = l.week_item_id and w.program_id = ${P}`);
  sql(`update public.programs set start_date = '2026-12-21' where id = ${P}`);
  sql(`update public.week_items w set day = 4, day_order = 0 ${running} and w.session_no = 1`);
  await page.reload();
  const later = day('Thursday').locator('.card', { hasText: 'Running' });
  await expect(later.getByRole('button', { name: 'Mark Running done' })).toHaveCount(0);
  await later.locator('button.body').click();
  await expect(later.getByRole('button', { name: 'RPE 5', exact: true })).toHaveCount(0);
  await expect(later.getByRole('button', { name: 'Skip', exact: true })).toHaveCount(0);
  expect(logged()).toBe('');
  expect(errors).toEqual([]);
});

test('done on its planned day: Auto-plan never changes when something was done', async ({ page }) => {
  const email = `planned-day3+${Date.now()}${Math.random().toString(36).slice(2, 6)}@example.com`;
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.setFixedTime(new Date('2026-12-17T10:00')); // a Thursday
  await signUpWithBlock(page, email, 'Goal');
  const P = `(select p.id from public.programs p join auth.users u on u.id = p.user_id where u.email = '${email}')`;
  const logged = () => sql(`select string_agg(to_char(l.logged_at at time zone 'UTC', 'YYYY-MM-DD'), ',' order by w.session_no)
    from public.logs l join public.week_items w on w.id = l.week_item_id join public.exercises e on e.id = w.exercise_id
    where w.program_id = ${P} and e.name = 'Running'`);
  const planned = () => sql(`select count(*) from public.week_items where program_id = ${P} and day is not null`);
  const synced = () => expect(page.getByText(/waiting to sync/)).toHaveCount(0);

  // A late week (started Monday 7, days 7–13): a run done today, not planned, then Auto-plan. No day of the plan is the 17th,
  // so it stays Not planned, on the 17th (owner, 2026-12-18).
  sql(`update public.programs set start_date = '2026-12-07' where id = ${P}`);
  sql(`update public.week_items set day = null, day_order = null where program_id = ${P}`);
  await page.reload();
  const loose = page.getByRole('group', { name: 'Not planned', exact: true }).locator('.card', { hasText: 'Running' }).first();
  await loose.getByRole('button', { name: 'Mark Running done' }).click();
  await synced();
  await expect.poll(logged).toBe('2026-12-17');
  await page.getByRole('button', { name: 'Auto-plan week' }).click();
  await expect.poll(planned).not.toBe('0');
  await synced();
  expect(logged()).toBe('2026-12-17');
  await expect(loose).toBeVisible(); // still under Not planned

  // Done before this week began (logged before the rule): Auto-plan still plans the week, and the date stays.
  sql(`delete from public.logs l using public.week_items w where w.id = l.week_item_id and w.program_id = ${P}`);
  sql(`update public.programs set start_date = '2026-12-14' where id = ${P}`);
  sql(`update public.week_items set day = null, day_order = null where program_id = ${P}`);
  sql(`insert into public.logs (week_item_id, exercise_id, user_id, done, logged_at)
    select w.id, w.exercise_id, p.user_id, true, '2026-12-12T11:00Z' from public.week_items w join public.programs p on p.id = w.program_id
    join public.exercises e on e.id = w.exercise_id where w.program_id = ${P} and e.name = 'Running' and w.session_no = 1`);
  await page.reload();
  await page.getByRole('button', { name: 'Auto-plan week' }).click();
  await expect(page.getByText(/hasn’t come/)).toHaveCount(0);
  await expect.poll(planned).not.toBe('0');
  await synced();
  expect(logged()).toBe('2026-12-12');
  await expect(page.getByRole('group', { name: 'Not planned', exact: true }).locator('.card', { hasText: 'Running' })).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('done on its planned day: Auto-plan places what was done in the week on its own day', async ({ page }) => {
  const email = `planned-day4+${Date.now()}${Math.random().toString(36).slice(2, 6)}@example.com`;
  await page.clock.setFixedTime(new Date('2026-12-17T10:00')); // a Thursday
  await signUpWithBlock(page, email, 'Goal');
  const P = `(select p.id from public.programs p join auth.users u on u.id = p.user_id where u.email = '${email}')`;
  sql(`update public.programs set start_date = '2026-12-14' where id = ${P}`);
  sql(`update public.week_items set day = null, day_order = null where program_id = ${P}`);
  sql(`insert into public.logs (week_item_id, exercise_id, user_id, done, logged_at)
    select w.id, w.exercise_id, p.user_id, true, '2026-12-15T11:00Z' from public.week_items w join public.programs p on p.id = w.program_id
    join public.exercises e on e.id = w.exercise_id where w.program_id = ${P} and e.name = 'Running' and w.session_no = 1`);
  await page.reload();
  await page.getByRole('button', { name: 'Auto-plan week' }).click();
  await expect(page.getByRole('group', { name: 'Tuesday', exact: true }).locator('.card', { hasText: 'Running' }).first()).toBeVisible();
  await expect.poll(() => sql(`select w.day from public.week_items w join public.logs l on l.week_item_id = w.id where w.program_id = ${P}`)).toBe('2');
});
