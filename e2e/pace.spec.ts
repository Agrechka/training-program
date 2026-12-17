import { expect, test } from '@playwright/test';
import { signUpWithBlock, sql } from './helpers.ts';

test('the home page says where I am in the week, and whether I keep up', async ({ page }) => {
  const email = `pace+${Date.now()}@example.com`;
  await page.clock.setFixedTime(new Date('2026-12-14T10:00'));
  await signUpWithBlock(page, email, 'Send my 7C project');
  const P = `(select p.id from public.programs p join auth.users u on u.id = p.user_id where u.email = '${email}')`;
  sql(`update public.programs set start_date = '2026-12-14' where id = ${P}`);
  const card = page.locator('section').first();
  const on = async (day: string) => { await page.clock.setFixedTime(new Date(`${day}T10:00`)); await page.reload(); await expect(card.getByText(/^Today: day/)).toBeVisible(); };

  await on('2026-12-14');
  await expect(card).toContainText('You’re on track to meet your targets');
  await expect(card).toContainText('Today: day 1 of 7');
  await card.screenshot({ path: 'test-results/pace-1.png' });

  await on('2026-12-17'); // Thursday, nothing done: 11 exercises, 3 days gone
  await expect(card).toContainText('Hurry up, you’re 4 exercises behind');
  await card.screenshot({ path: 'test-results/pace-behind.png' });

  // Doing them moves it on, at once.
  for (const i of [0, 1, 2, 3]) sql(`insert into public.logs (week_item_id, user_id, rpe) select w.id, p.user_id, 7 from public.week_items w join public.programs p on p.id = w.program_id where p.id = ${P} order by w.id offset ${i} limit 1`);
  await on('2026-12-17');
  await expect(card).toContainText('You’re on track to meet your targets');
  await card.screenshot({ path: 'test-results/pace-on.png' });
  const before = await card.locator('progress').getAttribute('value');
  await page.locator('.card', { hasText: 'Running' }).getByRole('button', { name: 'Mark Running done' }).first().click();
  await expect(card.locator('progress')).not.toHaveAttribute('value', before!);
  await page.evaluate(() => scrollTo(0, 0));
  await page.screenshot({ path: 'test-results/pace-home.png' });

  // With a plan, what's planned for later isn't late.
  sql(`delete from public.logs where week_item_id in (select id from public.week_items where program_id = ${P}); update public.week_items set day = 6 where program_id = ${P}`);
  await on('2026-12-17');
  await expect(card).toContainText('You’re on track to meet your targets');

  await on('2026-12-23');
  await expect(card).toContainText('The 7 days are over: finish the week when you’re ready');
  await expect(card.getByText('Today: day 10', { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 320, height: 700 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await card.screenshot({ path: 'test-results/pace-narrow.png' });
});
