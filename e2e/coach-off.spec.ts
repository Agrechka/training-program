import { expect, test } from '@playwright/test';
import { finishWeek, signUpWithBlock, sql, weekPassed } from './helpers.ts';

// Owner, 2026-12-21: an exercise that isn't adaptive starts next week from what was done.
test('not adaptive: next week starts from what was done', async ({ page }) => {
  const email = `coachoff+${Date.now()}${Math.random().toString(36).slice(2, 6)}@example.com`;
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await signUpWithBlock(page, email, 'Goal');
  const P = `(select p.id from public.programs p join auth.users u on u.id = p.user_id where u.email = '${email}')`;
  const target = () => sql(`select string_agg(w.target_minutes::text, ',' order by w.session_no) from public.week_items w
    join public.exercises e on e.id = w.exercise_id where w.program_id = ${P} and e.name = 'Running' and w.week_no = 2`);

  // Running: 30 min planned, 40 done.
  const run = page.locator('.card', { hasText: 'Running' }).first();
  await run.locator('button.body').click();
  await run.getByRole('button', { name: 'Numbers & note' }).click();
  await run.getByLabel('min', { exact: true }).fill('40');
  await run.getByRole('button', { name: 'Mark Running done' }).click(); // typed numbers wait for the circle (2026-12-21)
  await expect(page.getByText(/waiting to sync/)).toHaveCount(0);
  await expect.poll(() => sql(`select count(*) from public.logs l join auth.users u on u.id = l.user_id where u.email = '${email}' and l.done`)).toBe('1');

  // A climbing session planned without minutes, done in 90 (owner, 2026-12-21).
  sql(`insert into public.logs (week_item_id, exercise_id, user_id, done, rpe, actual_minutes, logged_at)
    select w.id, w.exercise_id, p.user_id, true, 6, 90, now() from public.week_items w join public.programs p on p.id = w.program_id
    join public.exercises e on e.id = w.exercise_id where w.program_id = ${P} and e.name = 'Bouldering' and w.session_no = 1`);
  await weekPassed(page, 7);
  await finishWeek(page);
  const row = page.locator('.card', { hasText: 'Running' }).filter({ hasText: 'as done last week' }).first();
  await expect(row).toBeVisible();
  await expect(row).toContainText('40');
  await page.screenshot({ path: 'test-results/coach-off-review.png', fullPage: true });
  await page.getByRole('button', { name: 'Start week 2' }).click();
  await expect.poll(target).toBe('40,40');
  expect(sql(`select string_agg(coalesce(w.target_minutes::text, '-'), ',' order by w.session_no) from public.week_items w
    join public.exercises e on e.id = w.exercise_id where w.program_id = ${P} and e.name = 'Bouldering' and w.week_no = 2`)).toBe('90,90');
  await expect(page.locator('.card', { hasText: 'Running' }).first()).toContainText('40 min');
  expect(errors).toEqual([]);
});
