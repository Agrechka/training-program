import { expect, test } from '@playwright/test';
import { createProgram, signUp, sql } from './helpers.ts';

test('a running protocol block can be changed: add, remove, sessions, numbers', async ({ page }) => {
  const email = `edit+${Date.now()}@example.com`;
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const mine = (q: string) => sql(q.replace('$ME', `(select id from auth.users where email = '${email}')`));
  const card = (name: string) => page.locator('.card', { hasText: name });
  await signUp(page, email);
  await createProgram(page, 'Bouldering', 'Goal');
  await page.getByRole('button', { name: 'Strength', exact: true }).click();
  await expect(card('Limit bouldering')).toBeVisible();
  await page.getByRole('button', { name: 'Start block' }).click();
  await expect(page.getByText('0/12 done')).toBeVisible();

  // Log the open-hand hangs, then edit the week.
  await card('Open-hand').locator('button.body').click();
  await card('Open-hand').getByRole('button', { name: 'RPE 8', exact: true }).click();
  await expect(page.getByText('1/12 done')).toBeVisible();
  await expect(page.getByText(/waiting to sync/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Edit week' }).click();

  // The cross asks first; "Keep", or the cross again, changes nothing.
  const cross = page.getByRole('button', { name: 'Remove Limit bouldering' });
  await cross.click();
  await expect(card('Limit bouldering').getByText('Remove this exercise?')).toBeVisible();
  await card('Limit bouldering').screenshot({ path: 'test-results/remove-asks.png' });
  await card('Limit bouldering').getByRole('button', { name: 'Keep' }).click();
  await cross.click();
  await cross.click();
  await expect(card('Limit bouldering').getByText('Remove this exercise?')).toHaveCount(0);
  await cross.click();
  await card('Limit bouldering').getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(card('Limit bouldering')).toHaveCount(0);
  await page.getByRole('button', { name: /^Remove Open-hand/ }).click(); // logged: asks first
  await card('Open-hand').getByRole('button', { name: 'Keep' }).click();
  await card('Mobility').locator('button.body').click();
  await card('Mobility').getByRole('button', { name: '2× a week', exact: true }).click();
  await card('Mobility').getByLabel('Times a week').fill('3');
  await card('Weighted pull-ups').locator('button.body').click();
  await card('Weighted pull-ups').getByLabel('kg', { exact: true }).fill('22');
  await page.getByRole('button', { name: '+ Add exercise' }).click();
  await page.getByLabel('Search exercises').fill('campus ladd');
  await expect(page.getByRole('button', { name: /^Campus ladders/ })).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: 'test-results/e-picker.png' });
  await page.getByRole('button', { name: /^Campus ladders/ }).click();
  await expect(page.locator('[data-ex]', { hasText: 'Campus ladders' })).toBeInViewport({ ratio: 1 });

  // A new exercise gets the whole form, and can be changed again from the block.
  await page.getByRole('button', { name: '+ Add exercise' }).click();
  await page.getByLabel('Search exercises').fill('Wrist curl');
  await page.getByRole('button', { name: '+ New exercise' }).click();
  const tile = page.getByRole('button', { name: 'Choose icon' }).locator('span').first();
  await expect(tile).toHaveAttribute('style', /--gray/); // until a body part is chosen
  for (const name of ['Sets', 'Reps', 'Weight']) await page.getByRole('button', { name, exact: true }).click();
  await page.getByRole('button', { name: 'Cardio', exact: true }).click();
  await expect(tile).toHaveAttribute('style', /--purple/);
  await page.getByRole('button', { name: 'Legs', exact: true }).click(); // the first group counts
  await expect(tile).toHaveAttribute('style', /--yellow/);
  await expect(page.getByTestId('group')).toHaveText('Shown with core, push and legs. With several, the first one here decides.');
  await page.screenshot({ path: 'test-results/c-form.png', fullPage: true });
  await page.getByRole('button', { name: 'Cardio', exact: true }).click();
  await page.getByRole('button', { name: 'Legs', exact: true }).click();
  await expect(tile).toHaveAttribute('style', /--gray/);
  await page.getByLabel('Description').fill('Slow and full range');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(card('Wrist curl')).toContainText('Slow and full range');
  await page.getByRole('button', { name: 'Edit Wrist curl' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Wrist curls');
  await expect(page.getByRole('group', { name: 'Colour' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Fingers', exact: true }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(card('Wrist curls').locator('button.body > span').first()).toHaveAttribute('style', /--blue/);
  await page.screenshot({ path: 'test-results/e-card.png' });
  // Recommended ones stay as they are.
  await card('Weighted pull-ups').locator('button.body').click();
  await expect(card('Weighted pull-ups').getByText('Adaptive: next week adjusts to your RPE')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit Weighted pull-ups' })).toHaveCount(0);
  await expect(card('Weighted pull-ups')).toContainText('+22kg'); // typed numbers stay
  await page.getByRole('button', { name: 'Save this week' }).click();

  // 12 − 3 limit + 1 mobility + campus + wrist curls
  await expect(page.getByText('1/12 done')).toBeVisible();
  await expect(card('Limit bouldering')).toHaveCount(0);
  await expect(card('Mobility')).toHaveCount(3);
  await expect(card('Weighted pull-ups')).toContainText('+22kg');
  await card('Campus ladders').locator('button.body').click();
  await expect(card('Campus ladders').getByText(/RPE 8 · 4 sets of 1 ladder/)).toBeVisible();

  // The next week carries the changes on, and the protocol itself is untouched.
  await page.getByRole('button', { name: 'Finish week' }).click();
  await expect(card('Wrist curls').last()).toContainText('this week');
  await expect(card('Limit bouldering')).toHaveCount(0);
  await page.getByRole('button', { name: 'Start week 2' }).click();
  await expect(page.getByText('Week 2 of 4')).toBeVisible();
  await expect(page.getByText('0/12 done')).toBeVisible();

  // Removing in week 2 keeps week 1 and its log.
  await page.getByRole('button', { name: 'Edit week' }).click();
  await page.getByRole('button', { name: /^Remove Open-hand/ }).click();
  await card('Open-hand').getByRole('button', { name: 'Remove', exact: true }).click();
  await page.getByRole('button', { name: 'Save this week' }).click();
  await expect(page.getByText('0/11 done')).toBeVisible();
  expect(mine(`select count(*) from public.logs where user_id = $ME`)).toBe('1');
  expect(errors).toEqual([]);
});
