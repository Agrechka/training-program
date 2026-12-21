import { expect, test } from '@playwright/test';
import { endBlock, signUpWithBlock, sql, weekPassed, finishWeek } from './helpers.ts';

// Thursday 3 December 2026: the week started on Monday 30 November, last month, so a run can be logged then
// (a day before the week can't: report e3bbf859; weeks are 7 days: decision 2026-12-18-weeks-of-seven-days).
const NOW = new Date('2026-12-03T10:00');
const day = (offset: number) => { const d = new Date(NOW); d.setDate(d.getDate() + offset); return d; };
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const label = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

test('the logbook shows what I logged, by day and by training program', async ({ page }) => {
  const email = `book+${Date.now()}@example.com`;
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.setFixedTime(NOW);
  await signUpWithBlock(page, email, 'Send my 7C project');
  sql(`update public.programs p set start_date = '2026-11-30' from auth.users u where u.id = p.user_id and u.email = '${email}'`);
  await page.reload();
  const synced = () => expect(page.getByText(/waiting to sync/)).toHaveCount(0);
  const book = () => page.getByRole('button', { name: 'LogBook', exact: true }).click();
  const card = (name: string) => page.locator('.card', { hasText: name }).first();

  // Pull-ups today, with other numbers than planned; a run logged for last month.
  await card('Weighted pull-ups').locator('button.body').click();
  await card('Weighted pull-ups').getByRole('button', { name: 'Numbers & note' }).click();
  await card('Weighted pull-ups').getByLabel('kg', { exact: true }).fill('21');
  await card('Weighted pull-ups').getByLabel('Note').fill('Last rep was slow');
  await card('Weighted pull-ups').getByRole('button', { name: 'RPE 9', exact: true }).click();
  await card('Weighted pull-ups').locator('button.body').click(); // closing saves what was typed
  const before = day(-3); // Monday 30 November
  await card('Running').locator('button.body').click();
  await card('Running').getByRole('button', { name: 'Numbers & note' }).click();
  await card('Running').getByLabel('Day').fill(iso(before));
  await card('Running').getByRole('button', { name: 'RPE 5', exact: true }).click();
  await card('Running').locator('button.body').click();
  await synced();
  // Correcting it later keeps the day.
  await card('Running').locator('button.body').click();
  await card('Running').getByRole('button', { name: 'RPE 6', exact: true }).click();
  await synced();
  await page.getByRole('button', { name: 'Add achievement' }).click();
  await page.getByLabel('Name', { exact: true }).fill('The Mandala');
  await page.getByLabel('Grade').fill('7C');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Week 1 of 5')).toBeVisible();

  // Calendar: today is open, with the achievement and the exact numbers.
  await book();
  await expect(page.getByRole('button', { name: `${label(day(0))}, 1 logged, achievement` })).toHaveAttribute('aria-pressed', 'true');
  await expect(card('The Mandala')).toContainText('7C');
  const pull = card('Weighted pull-ups');
  await expect(pull).toContainText('3×3 +21kg');
  await expect(pull).toContainText('RPE 9');
  await pull.locator('button.body').click();
  await expect(pull.locator('dl')).toContainText('3×3 +18kg'); // planned
  await expect(pull).toContainText('Last rep was slow');
  await expect(card('Running')).toHaveCount(0);

  // Last month has the run.
  await page.getByRole('button', { name: 'Previous month' }).click();
  await expect(page.getByRole('heading', { name: label(before) })).toBeVisible();
  await expect(card('Running')).toContainText('RPE 6');
  await page.getByRole('button', { name: 'Next month' }).click();
  await expect(page.getByRole('button', { name: 'Next month' })).toBeDisabled();

  // From an exercise to its week, block and training program.
  await pull.locator('button.body').click();
  await pull.getByRole('button', { name: 'Winter › Strength › Week 1' }).click();
  await expect(page.getByRole('heading', { name: 'Strength' })).toBeVisible();
  await expect(page.getByText('Winter · Goal: Send my 7C project')).toBeVisible();
  await expect(page.getByText('2/11 done')).toBeVisible();
  await expect(card('Max hangs')).toContainText('not logged');
  await expect(page.getByRole('heading', { name: 'Achievements in this block' })).toBeVisible();

  // Week 2 and an ended block stay in the book.
  await page.goto('/#/');
  await weekPassed(page, 7);
  await finishWeek(page);
  await page.getByRole('button', { name: 'Start week 2' }).click();
  await weekPassed(page);
  await expect(page.getByText('Week 2 of 5')).toBeVisible();
  await endBlock(page);
  await expect(page.getByRole('button', { name: 'Create a power block' })).toBeVisible();
  await book();
  await page.getByRole('button', { name: 'Training programs' }).click();
  await page.getByRole('button', { name: /^Strength/ }).click();
  await expect(page.getByRole('button', { name: 'Deload week' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('0/7 done')).toBeVisible();
  await page.getByRole('button', { name: 'Week 2' }).click();
  await expect(page.getByText('0/11 done')).toBeVisible();
  await page.getByRole('button', { name: 'Week 1' }).click();
  await expect(card('Weighted pull-ups')).toContainText('3×3 +21kg');

  // An achievement added by mistake can be deleted, after asking.
  await page.goto('/#/logbook');
  const send = card('The Mandala');
  await send.locator('button.body').click();
  await send.getByRole('button', { name: 'Delete The Mandala' }).click();
  await send.screenshot({ path: 'test-results/l-ask.png' });
  await send.getByRole('button', { name: 'Keep' }).click();
  await page.screenshot({ path: 'test-results/l-delete.png' });
  await expect(send).toBeVisible();
  await send.getByRole('button', { name: 'Delete The Mandala' }).click();
  await send.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(send).toHaveCount(0);
  await expect(page.getByRole('button', { name: `${label(day(0))}, 1 logged`, exact: true })).toBeVisible();
  await page.reload();
  await expect(card('Weighted pull-ups')).toBeVisible();
  await expect(send).toHaveCount(0);

  expect(sql(`select count(distinct logged_at::date) from public.logs l join auth.users u on u.id = l.user_id where u.email = '${email}' and l.done`)).toBe('2'); // done ones; week 1's others were skipped when it was finished
  expect(errors).toEqual([]);
});
