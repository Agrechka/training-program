import { expect, test } from '@playwright/test';
import { signUpWithBlock, sql } from './helpers.ts';

test('the home page says how much I trained this week, and whether I keep up', async ({ page }) => {
  const email = `pace+${Date.now()}@example.com`;
  await page.clock.setFixedTime(new Date('2026-12-14T10:00'));
  await signUpWithBlock(page, email, 'Send my 7C project');
  const P = `(select p.id from public.programs p join auth.users u on u.id = p.user_id where u.email = '${email}')`;
  sql(`update public.programs set start_date = '2026-12-14' where id = ${P}`);
  const card = page.locator('section').first();
  const days = card.getByRole('img');
  const on = async (day: string) => { await page.clock.setFixedTime(new Date(`${day}T10:00`)); await page.reload(); await expect(days).toBeVisible(); };
  const fill = (n: number) => card.locator('.seg i').nth(n).evaluate((e) => parseFloat((e as HTMLElement).style.width));

  await on('2026-12-14');
  await expect(card.locator('.top')).toHaveText('Winter·Send my 7C project'); // the program and its goal on top
  await expect(card.locator('.when')).toHaveText('Week 1 of 5');
  // A long goal is cut short with "…"; a tap shows it whole, another cuts it again.
  const goal = card.getByRole('button', { name: /^Goal:/ });
  const long = 'Send my 7C project in Fontainebleau before the spring, and climb 8a on rope by the end of the summer';
  sql(`update public.cycles set goal = '${long}' where name = 'Winter' and user_id = (select id from auth.users where email = '${email}')`);
  await page.reload();
  await expect(goal).toHaveText(long);
  expect(await goal.evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true);
  const short = (await goal.boundingBox())!.height;
  await card.screenshot({ path: 'test-results/goal-short.png' });
  await goal.click();
  await expect(goal).toHaveAttribute('aria-expanded', 'true');
  expect((await goal.boundingBox())!.height).toBeGreaterThan(short * 1.5);
  await card.screenshot({ path: 'test-results/goal-whole.png' });
  await goal.click();
  expect((await goal.boundingBox())!.height).toBe(short);
  sql(`update public.cycles set goal = 'Send my 7C project' where name = 'Winter' and user_id = (select id from auth.users where email = '${email}')`);
  await page.reload();
  await expect(card.getByText('Trained this week')).toBeVisible();
  await expect(card.locator('.big')).toHaveText('0 min of 2 h 30');
  await expect(card.locator('.status')).toHaveText('On schedule');
  await expect(card.locator('.letter.today')).toHaveText('M');
  await expect(card.getByText('11 exercises left', { exact: true })).toBeVisible();
  await card.screenshot({ path: 'test-results/pace-1.png' });

  await on('2026-12-17'); // Thursday, nothing done: 3 days of the week's time are gone
  await expect(card.locator('.status')).toHaveText(/^(\d+ h )?\d+( min)? behind$/);
  await expect(card.locator('.letter.today')).toHaveText('T');
  await expect(card.locator('.letter').nth(3)).toHaveClass(/today/);
  await expect(card.locator('.seg i.late')).toHaveCount(7); // yellow
  await expect(days).toHaveAttribute('aria-label', /Behind schedule/);
  await card.screenshot({ path: 'test-results/pace-behind.png' });

  // Doing them moves it on: everything but the runs, 1 h 30 of 2 h 30.
  sql(`insert into public.logs (week_item_id, user_id, rpe) select w.id, p.user_id, 7 from public.week_items w join public.programs p on p.id = w.program_id join public.exercises e on e.id = w.exercise_id where p.id = ${P} and e.name <> 'Running'`);
  await on('2026-12-17');
  await expect(card.locator('.big')).toHaveText('1 h 30 of 2 h 30');
  await expect(card.locator('.status')).toHaveText('Ahead of schedule'); // 1 h 26 due by tonight, no margin
  await expect(card.locator('.seg i.late')).toHaveCount(0); // green
  expect(await fill(0)).toBe(100);
  expect(await fill(3)).toBe(100); // 90 of 150 min is 4.2 sevenths
  expect(await fill(4)).toBeGreaterThan(10);
  expect(await fill(5)).toBe(0);
  await expect(card.getByText('2 exercises left', { exact: true })).toBeVisible();
  await card.screenshot({ path: 'test-results/pace-on.png' });
  await page.locator('.card', { hasText: 'Running' }).getByRole('button', { name: 'Mark Running done' }).first().click();
  await expect(card.getByText('1 exercise left', { exact: true })).toBeVisible();
  await page.evaluate(() => scrollTo(0, 0));
  await page.screenshot({ path: 'test-results/pace-home.png' });

  // The program's name opens the program, with its goal.
  await card.getByRole('button', { name: 'Training program Winter' }).click();
  await expect(page.getByLabel('Final goal')).toHaveValue('Send my 7C project');
  await page.goBack();

  sql(`delete from public.logs where week_item_id in (select id from public.week_items where program_id = ${P})`);
  await on('2026-12-23');
  await expect(card.locator('.status')).toHaveText('Finish by Sunday 27'); // week 2 started on the 21st; this one can be finished until day 14
  await expect(card.locator('.letter.today')).toHaveCount(0);
  await page.setViewportSize({ width: 320, height: 700 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await card.screenshot({ path: 'test-results/pace-narrow.png' });

  // A week started on a Wednesday: the letters start on Wednesday.
  sql(`update public.programs set start_date = '2026-12-16' where id = ${P}`);
  await on('2026-12-17');
  await expect(card.locator('.letter')).toHaveText(['W', 'T', 'F', 'S', 'S', 'M', 'T']);
  await expect(card.locator('.letter.today')).toHaveText('T');
});
