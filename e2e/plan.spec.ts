import { expect, test, type Locator, type Page } from '@playwright/test';
import { signUpWithBlock, sql } from './helpers.ts';

const center = async (l: Locator) => { const b = (await l.boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };

/** A real finger: touch events through the browser, so touch-action and scrolling apply. */
async function swipe(page: Page, from: Locator, to: Locator) {
  const cdp = await page.context().newCDPSession(page);
  const a = await center(from), b = await center(to);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [a] });
  for (let i = 1; i <= 10; i++)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a.x + (b.x - a.x) * i / 10, y: a.y + (b.y - a.y) * i / 10 }] });
  await page.screenshot({ path: 'test-results/plan-drag.png' });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test('plan the week by dragging or tapping', async ({ page }) => {
  const email = `plan+${Date.now()}@example.com`;
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await signUpWithBlock(page, email, 'Goal');
  await page.getByRole('button', { name: 'Plan your week' }).click();
  const day = (name: string) => page.getByRole('group', { name, exact: true });
  const tray = day('Not planned');
  await expect(tray.locator('.tile')).toHaveCount(11);
  await page.screenshot({ path: 'test-results/plan-start.png', fullPage: true });

  await swipe(page, tray.getByRole('button', { name: 'Max hangs 1/2' }), day('Monday'));
  await expect(day('Monday').getByRole('button', { name: 'Max hangs 1/2' })).toBeVisible();
  await expect(tray.locator('.tile')).toHaveCount(10);

  // Mouse, then tap + tap.
  const a = await center(tray.getByRole('button', { name: 'Bouldering 1/2' })), b = await center(day('Monday'));
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
  await expect(day('Monday').locator('.tile')).toHaveCount(2);
  await tray.getByRole('button', { name: 'Weighted pull-ups' }).click();
  await page.getByRole('button', { name: 'Move to Thursday' }).click();
  await expect(day('Thursday').locator('.tile')).toHaveCount(1);
  // And back off the plan.
  await day('Monday').getByRole('button', { name: 'Bouldering 1/2' }).click();
  await page.getByRole('button', { name: 'Move to Not planned' }).click();
  await expect(day('Monday').locator('.tile')).toHaveCount(1);
  await page.screenshot({ path: 'test-results/plan.png', fullPage: true });

  await expect.poll(() => sql(`select string_agg(e.name || ' ' || w.day, ', ' order by w.day) from public.week_items w join public.exercises e on e.id = w.exercise_id
    join public.programs p on p.id = w.program_id join auth.users u on u.id = p.user_id where u.email = '${email}' and w.day is not null`)).toBe('Max hangs 1, Weighted pull-ups 4');
  await page.reload();
  await expect(day('Thursday').getByRole('button', { name: 'Weighted pull-ups' })).toBeVisible();
  await page.getByRole('button', { name: '‹ Back' }).click();
  await expect(page.locator('.card', { hasText: 'Weighted pull-ups' })).toContainText('Thu');

  // Next week starts from the same plan.
  await page.getByRole('button', { name: 'Finish week' }).click();
  await page.getByRole('button', { name: 'Start week 2' }).click();
  await expect(page.getByText('Week 2 of')).toBeVisible();
  await expect(page.locator('.card', { hasText: 'Weighted pull-ups' })).toContainText('Thu');
  expect(errors).toEqual([]);
});
