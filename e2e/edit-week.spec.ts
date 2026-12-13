import { expect, test } from '@playwright/test';
import { signUp, sql } from './helpers.ts';

test('a running protocol block can be changed: add, remove, sessions, numbers', async ({ page }) => {
  const email = `edit+${Date.now()}@example.com`;
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const mine = (q: string) => sql(q.replace('$ME', `(select id from auth.users where email = '${email}')`));
  const card = (name: string) => page.locator('.card', { hasText: name });
  await signUp(page, email);
  await page.getByRole('button', { name: 'Create a block' }).click();
  await page.getByRole('button', { name: 'Bouldering', exact: true }).click();
  await page.getByRole('button', { name: 'Strength', exact: true }).click();
  await page.getByLabel('Goal of the cycle').fill('Goal');
  await expect(card('Limit bouldering')).toBeVisible();
  await page.getByRole('button', { name: 'Start block' }).click();
  await expect(page.getByText('0/12 done')).toBeVisible();

  // Log the open-hand hangs, then edit the week.
  await card('Open-hand').locator('button.body').click();
  await card('Open-hand').getByRole('button', { name: 'RPE 8', exact: true }).click();
  await expect(page.getByText('1/12 done')).toBeVisible();
  await expect(page.getByText(/waiting to sync/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Edit week' }).click();

  await page.getByRole('button', { name: 'Remove Limit bouldering' }).click();
  await expect(card('Limit bouldering')).toHaveCount(0);
  await page.getByRole('button', { name: /^Remove Open-hand/ }).click(); // logged: asks first
  await card('Open-hand').getByRole('button', { name: 'Keep' }).click();
  await card('Mobility').locator('button.body').click();
  await card('Mobility').getByLabel('per week').fill('3');
  await card('Weighted pull-ups').locator('button.body').click();
  await card('Weighted pull-ups').getByLabel('kg').fill('22');
  await page.getByLabel('Goal of the cycle').fill('Better goal');
  await page.getByRole('button', { name: '+ Add exercise' }).click();
  await page.getByLabel('Search exercises').fill('campus ladd');
  await expect(page.getByRole('button', { name: /^Campus ladders/ })).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: 'test-results/e-picker.png' });
  await page.getByRole('button', { name: /^Campus ladders/ }).click();
  await expect(page.locator('[data-ex]').last()).toContainText('Campus ladders');

  // A new exercise gets the whole form, and can be changed again from the block.
  await page.getByRole('button', { name: '+ Add exercise' }).click();
  await page.getByLabel('Search exercises').fill('Wrist curl');
  await page.getByRole('button', { name: '+ New exercise' }).click();
  await page.getByRole('button', { name: 'Choose icon' }).click();
  await page.getByRole('button', { name: 'green', exact: true }).click();
  await page.getByLabel('Description').fill('Slow and full range');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(card('Wrist curl')).toContainText('Slow and full range');
  await page.getByRole('button', { name: 'Edit Wrist curl' }).click();
  await page.getByLabel('Name').fill('Wrist curls');
  await page.getByRole('button', { name: 'Choose icon' }).click();
  await page.getByRole('button', { name: 'red', exact: true }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(card('Wrist curls').locator('button.body > span').first()).toHaveAttribute('style', /--red/);
  await page.screenshot({ path: 'test-results/e-card.png' });
  // So can one that was already there.
  await card('Weighted pull-ups').locator('button.body').click();
  await page.getByRole('button', { name: 'Edit Weighted pull-ups' }).click();
  await page.getByLabel('Name').fill('Heavy weighted pull-ups');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(card('Heavy weighted pull-ups')).toContainText('+22kg'); // typed numbers stay
  await page.getByRole('button', { name: 'Save this week' }).click();

  // 12 − limit + 1 mobility + campus + wrist curls
  await expect(page.getByText('1/14 done')).toBeVisible();
  await expect(card('Limit bouldering')).toHaveCount(0);
  await expect(card('Mobility')).toHaveCount(3);
  await expect(card('Heavy weighted pull-ups')).toContainText('+22kg');
  await expect(page.getByText('Cycle goal: Better goal')).toBeVisible();
  await card('Campus ladders').locator('button.body').click();
  await expect(card('Campus ladders').getByText(/RPE 8 · 4 sets of 1 ladder/)).toBeVisible();

  // The next week carries the changes on, and the protocol itself is untouched.
  await page.getByRole('button', { name: 'Finish week' }).click();
  await expect(card('Wrist curls')).toBeVisible();
  await expect(card('Limit bouldering')).toHaveCount(0);
  await page.getByRole('button', { name: 'Start week 2' }).click();
  await expect(page.getByText('Week 2 of 4')).toBeVisible();
  await expect(page.getByText('0/14 done')).toBeVisible();

  // Removing in week 2 keeps week 1 and its log.
  await page.getByRole('button', { name: 'Edit week' }).click();
  await page.getByRole('button', { name: /^Remove Open-hand/ }).click();
  await page.getByRole('button', { name: 'Save this week' }).click();
  await expect(page.getByText('0/13 done')).toBeVisible();
  expect(mine(`select count(*) from public.logs where user_id = $ME`)).toBe('1');
  expect(errors).toEqual([]);
});
