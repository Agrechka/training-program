import { expect, test } from '@playwright/test';
import { signUp, signUpWithBlock, sql } from './helpers.ts';

test('start a protocol, adjust it, and go on to the next phase', async ({ page }) => {
  const email = `proto+${Date.now()}@example.com`;
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await signUp(page, email);
  await page.getByRole('button', { name: 'Create a block' }).click();
  await expect(page.getByRole('button', { name: 'Sport climbing' })).toBeVisible();
  await page.screenshot({ path: 'test-results/p-start.png' });
  await page.getByRole('button', { name: 'Mix' }).click();
  await page.getByRole('button', { name: 'Strength', exact: true }).click();

  const names = () => page.locator('.card strong').allInnerTexts();
  await expect.poll(names).toContain('Half-crimp max dead hangs');
  const first = await names();
  expect(first).toEqual(expect.arrayContaining(['Open-hand max dead hangs', 'Limit bouldering', 'Sport climbing session', 'Weighted pull-ups']));
  const limit = page.locator('.card', { hasText: 'Limit bouldering' });
  await expect(limit).toContainText('A few very hard problems, with long rests.');
  await limit.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'test-results/p-strength.png', fullPage: true });
  await limit.locator('button.body').click();
  await expect(limit).toContainText('Rest 3–5 min between tries.');

  // The slider trades exercises for climbing, and keeps the extras already there.
  const slider = page.getByLabel(/^Climbing/);
  await expect(slider).toHaveValue('3');
  const climbs = () => page.locator('.card', { hasText: /session · \d/ }).evaluateAll((els) =>
    els.reduce((n, e) => n + Number(/session · (\d)×/.exec(e.textContent ?? '')![1]), 0));
  expect(await climbs()).toBe(3);
  await slider.fill('5');
  await expect.poll(climbs).toBe(5);
  const busyWeek = await names();
  expect(busyWeek.length).toBeLessThan(first.length);
  expect(busyWeek).not.toContain('Open-hand max dead hangs');
  await slider.fill('1');
  await expect.poll(climbs).toBe(1);
  expect((await names()).length).toBeGreaterThan(busyWeek.length);
  await slider.fill('3');
  await expect.poll(climbs).toBe(3);
  await page.getByRole('button', { name: 'Remove Board session' }).click();
  await slider.fill('4');
  await expect.poll(names).toContain('Volume bouldering');
  expect(await names()).not.toContain('Board session'); // what I removed stays out
  await slider.fill('3');
  await expect.poll(names).not.toContain('Volume bouldering');
  first.splice(0, first.length, ...(await names()));

  // My own weight and my own addition survive a shuffle; the random picks change.
  const pull = page.locator('.card').nth(first.indexOf('Weighted pull-ups'));
  await pull.locator('button.body').click();
  await pull.getByLabel('kg').fill('20');
  await page.getByRole('button', { name: '+ Add exercise' }).click();
  await page.getByLabel('Search exercises').fill('Finger rolls');
  await page.getByRole('button', { name: '+ New exercise' }).click();
  await expect(page.getByLabel('Name')).toHaveValue('Finger rolls');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('[data-ex]').last()).toContainText('Finger rolls');
  await page.getByRole('button', { name: 'Swap extras' }).click();
  await expect.poll(async () => JSON.stringify(await names())).not.toBe(JSON.stringify([...first, 'Finger rolls']));
  const second = await names();
  expect(second).toContain('Finger rolls');
  expect(second).toHaveLength(first.length + 1);
  await expect(page.locator('.card', { hasText: 'Weighted pull-ups' })).toContainText('4×3 +20kg');

  await page.getByLabel('Goal of the cycle').fill('Hang +20 kg');
  await page.getByRole('button', { name: 'Start block' }).click();
  await expect(page.getByText('Week 1 of 4')).toBeVisible();
  await page.screenshot({ path: 'test-results/p-week.png' });
  await page.locator('.card', { hasText: 'Limit bouldering' }).locator('button.body').click();
  await expect(page.getByText(/RPE 9 · 3–4 problems/)).toBeVisible();

  // End it early: the next phase is ready, with the same choice and my weight.
  await page.getByRole('button', { name: 'Edit week' }).click();
  await page.getByRole('button', { name: 'End this block and start a new one' }).click();
  await page.getByRole('button', { name: 'End block' }).click();
  await expect(page.getByRole('button', { name: 'Power', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Goal of the cycle')).toHaveValue('Hang +20 kg'); // one goal for the whole cycle
  const campus = async () => (await names()).some((n) => n.startsWith('Campus'));
  await expect.poll(campus).toBe(true);
  expect(await names()).not.toContain('Finger rolls');
  await page.getByRole('button', { name: 'Power endurance' }).click();
  await expect.poll(names).toContain('Bouldering 4×4s');
  const pe = await names();
  expect(pe).toContain('Back-to-back routes');
  expect(await campus()).toBe(false);
  await expect(page.locator('.card', { hasText: 'Weighted pull-ups' })).toContainText('2×3 +20kg');
  expect(sql(`select p.climbing || ':' || p.status from public.programs p join auth.users u on u.id = p.user_id where u.email = '${email}'`)).toBe('both:completed');
  expect(errors).toEqual([]);
});

test('an account with an older block can switch to a protocol and keeps its own names and weights', async ({ page }) => {
  const email = `switch+${Date.now()}@example.com`;
  await signUpWithBlock(page, email, 'Old goal');
  await page.getByRole('button', { name: 'Edit week' }).click();
  await page.getByRole('button', { name: 'End this block and start a new one' }).click();
  await page.getByRole('button', { name: 'End block' }).click();
  await page.getByRole('button', { name: 'Bouldering', exact: true }).click();
  await page.getByRole('button', { name: 'Strength', exact: true }).click();
  const hang = page.locator('.card').first();
  await expect(hang).toContainText('Max hangs');
  await expect(hang).toContainText('3×3×7s +10kg @20mm · 1× a week');
  await page.getByLabel('Goal of the cycle').fill('New goal');
  await page.getByRole('button', { name: 'Start block' }).click();
  await expect(page.getByText('Week 1 of 4')).toBeVisible();
  // Bouldering: power endurance is optional, so after Power comes Performance, then a new cycle with a new goal.
  const end = async () => {
    await page.getByRole('button', { name: 'Edit week' }).click();
    await page.getByRole('button', { name: 'End this block and start a new one' }).click();
    await page.getByRole('button', { name: 'End block' }).click();
  };
  const phase = (name: string) => expect(page.getByRole('button', { name, exact: true })).toHaveAttribute('aria-pressed', 'true');
  await end();
  await phase('Power');
  await expect(page.getByRole('button', { name: 'Power endurance (optional)' })).toBeVisible();
  await page.getByRole('button', { name: 'Start block' }).click();
  await end();
  await phase('Performance');
  await expect(page.getByLabel('Goal of the cycle')).toHaveValue('New goal');
  await page.getByRole('button', { name: 'Start block' }).click();
  await end();
  await phase('General fitness');
  await expect(page.getByLabel('Goal of the cycle')).toHaveValue('');
  await page.getByRole('button', { name: 'Strength', exact: true }).click();
  await page.getByLabel('Goal of the cycle').fill('Next goal');
  await page.getByRole('button', { name: 'Start block' }).click();
  await page.locator('.card', { hasText: 'Max hangs' }).locator('button.body').click();
  await expect(page.getByText(/RPE 8 · 3 sets of 3 hangs/)).toBeVisible();
});
