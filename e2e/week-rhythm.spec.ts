import { expect, test } from '@playwright/test';
import { signUpWithBlock, sql } from './helpers.ts';

// Every week is 7 days, on a fixed rhythm from week 1 (owner, decision 2026-12-18-weeks-of-seven-days).
test('weeks of 7 days: to come, finished early, late, inactive and restarted', async ({ page }) => {
  const email = `rhythm+${Date.now()}${Math.random().toString(36).slice(2, 6)}@example.com`;
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.setFixedTime(new Date('2026-12-17T10:00')); // a Thursday
  await signUpWithBlock(page, email, 'Goal');
  const P = `(select p.id from public.programs p join auth.users u on u.id = p.user_id where u.email = '${email}' and p.status = 'active')`;
  const card = page.locator('section').first();
  const status = card.locator('.status');
  const startOn = async (day: string) => { sql(`update public.programs set start_date = '${day}' where id = ${P}`); await page.reload(); };

  // A block that starts on Monday: week 1 can be planned, nothing ticked yet.
  await startOn('2026-12-21');
  await expect(status).toHaveText('Starts Monday');
  await expect(page.getByText('Week 1 starts Monday 21 December')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Finish week' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Mark Running done' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Auto-plan week' })).toBeVisible();
  await page.screenshot({ path: 'test-results/rhythm-to-come.png' });

  // Started on a Sunday: day 1 is that Sunday, no exception for the weekend.
  await startOn('2026-12-13');
  await expect(card.locator('.letter')).toHaveText(['S', 'M', 'T', 'W', 'T', 'F', 'S']);
  await expect(card.locator('.letter.today')).toHaveText('T');

  // Started 10 days ago: week 2 has started, and week 1 can still be finished until day 14 (Sunday 20).
  await startOn('2026-12-07');
  await expect(status).toHaveText('Finish by Sunday 20');
  await expect(page.getByRole('button', { name: 'Finish week' })).toBeEnabled(); // its 7 days are over: as it is
  await card.screenshot({ path: 'test-results/rhythm-late.png' });

  // Finished early, on day 4: week 2 is there at once, to plan; nothing can be ticked before Monday 21 (owner, 2026-12-18).
  await startOn('2026-12-14');
  // Before its 7 days are over, a week can only be finished once every exercise is logged, done or skipped (owner, 2026-12-18).
  await expect(page.getByRole('button', { name: 'Finish week' })).toBeDisabled();
  await expect(page.getByText('Log or skip every exercise to finish before Monday')).toBeVisible();
  await page.screenshot({ path: 'test-results/rhythm-finish-early.png' });
  await page.goto('/#/review');
  await expect(page.getByRole('button', { name: 'Finish week' })).toBeVisible(); // sent back home
  sql(`insert into public.logs (week_item_id, exercise_id, user_id, done, logged_at)
    select w.id, w.exercise_id, p.user_id, false, '2026-12-15T11:00Z' from public.week_items w join public.programs p on p.id = w.program_id where w.program_id = ${P}`);
  await page.reload();
  await expect(page.getByText('Log or skip every exercise to finish before Monday')).toHaveCount(0);
  await page.getByRole('button', { name: 'Finish week' }).click();
  await page.getByRole('button', { name: 'Start week 2' }).click();
  await expect(card.getByText('Week 2 of 5')).toBeVisible();
  await expect(status).toHaveText('Starts Monday');
  await expect(page.getByText('Week 2 starts Monday 21 December')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Finish week' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Auto-plan week' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit week' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mark Running done' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Auto-plan week' }).click();
  await expect(page.locator('.day .tag', { hasText: 'Today' })).toHaveCount(0); // today belongs to week 1, not this one
  await expect(page.getByRole('group', { name: 'Monday', exact: true })).toBeVisible();
  await page.screenshot({ path: 'test-results/rhythm-early.png', fullPage: true });
  // On Monday, week 2 can be ticked.
  await page.clock.setFixedTime(new Date('2026-12-21T10:00'));
  await page.reload();
  await expect(page.getByRole('button', { name: 'Finish week' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mark Running done' }).first()).toBeVisible();

  // Not finished by day 14: it's been a while; the block starts again from week 1, today. Its logs stay.
  sql(`update public.week_items w set day = null where program_id = ${P}`);
  await page.clock.setFixedTime(new Date('2027-01-04T10:00')); // week 2 started 14 days ago
  await page.reload();
  await expect(page.getByText('It’s been a while.')).toBeVisible();
  await expect(card.getByText('Stopped in week 2')).toBeVisible();
  await page.screenshot({ path: 'test-results/rhythm-inactive.png' });
  await page.getByRole('button', { name: 'Restart Strength' }).click();
  await expect(page.getByText('Week 1 of 5')).toBeVisible();
  await expect(status).not.toHaveText('Week done');
  expect(sql(`select string_agg(p.status || ':' || p.start_date, ',' order by p.created_at) from public.programs p join auth.users u on u.id = p.user_id where u.email = '${email}'`))
    .toBe('completed:2026-12-14,active:2027-01-04');
  expect(sql(`select count(*) from public.logs l join auth.users u on u.id = l.user_id where u.email = '${email}'`)).toBe('11'); // week 1's, kept
  expect(errors).toEqual([]);
});

test('the next block keeps the rhythm: it starts 7 days after the deload week did', async ({ page }) => {
  const email = `rhythm2+${Date.now()}${Math.random().toString(36).slice(2, 6)}@example.com`;
  await page.clock.setFixedTime(new Date('2026-12-17T10:00')); // a Thursday
  await signUpWithBlock(page, email, 'Goal');
  const P = `(select p.id from public.programs p join auth.users u on u.id = p.user_id where u.email = '${email}')`;
  // A 4-week block from 16 November: its deload week (week 5) started on Monday 14 December, and was finished early.
  sql(`update public.programs set start_date = '2026-11-16', weeks = 4 where id = ${P}`);
  sql(`insert into public.week_items (exercise_id, program_id, type, week_no, session_no)
    select exercise_id, program_id, type, 5, session_no from public.week_items where program_id = ${P} and week_no = 1`);
  sql(`update public.programs set status = 'completed', completed_at = now() where id = ${P}`);
  await page.goto('/#/editor/power');
  await expect(page.getByText('Monday 21 December')).toBeVisible();
  await expect(page.locator('input#start')).toHaveCount(0); // no field: it can't be moved
  await page.getByRole('button', { name: 'About the start date' }).click();
  await expect(page.getByText('Weeks are 7 days. This block starts the day after your deload week.')).toBeVisible();
  await page.screenshot({ path: 'test-results/rhythm-editor.png' });
});
