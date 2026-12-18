import { expect, test } from '@playwright/test';
import { signUp, sql, weekPassed } from './helpers.ts';

// The owner's day (2026-12-19): planned 4×3 at +20 kg, 2 reps at 20 and 18, then 3 at 16.
test('the aim comes from the block, and next week takes the weight that worked', async ({ page }) => {
  const email = `aim+${Date.now()}@example.com`;
  await signUp(page, email);
  sql(`select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, false) from auth.users where email = '${email}';
    insert into public.cycles (user_id, name, goal, climbing) select id, 'Winter', 'Goal', 'bouldering' from auth.users where email = '${email}';
    select public.create_program('{"theme":"strength","weeks":4,"exercises":[
    {"name":"Half-crimp max dead hangs","movement_key":"max-hang","type":"HANG","grip":"half_crimp","coach_enabled":true,"target":{"sets":3,"reps_per_set":3,"on_s":7,"off_s":180,"added_kg":10,"edge_mm":20}},
    {"name":"Weighted pull-ups","movement_key":"weighted-pullup","type":"REPS","coach_enabled":true,"target":{"sets":4,"reps":3,"added_kg":20}}]}'::jsonb)`);
  await page.reload();
  const hang = page.locator('.card', { hasText: 'Half-crimp' }), pull = page.locator('.card', { hasText: 'Weighted pull-ups' });

  await hang.locator('button.body').click();
  await expect(hang.getByText('Aim: RPE 9–10')).toBeVisible();
  await expect(hang.getByText(/New to hanging/)).toBeVisible();
  await expect(hang.getByText(/before you would fall/)).toHaveCount(0);
  await hang.getByRole('button', { name: 'RPE 9', exact: true }).click();
  await hang.screenshot({ path: 'test-results/aim-hang.png' });
  await hang.locator('button.body').click();

  await pull.locator('button.body').click();
  await expect(pull.getByText('Aim: RPE 9–10')).toBeVisible();
  await pull.getByRole('button', { name: 'Numbers & note' }).click();
  await pull.getByRole('button', { name: 'Different for each set' }).click();
  for (const [set, reps, kg] of [[1, '2', '20'], [2, '2', '18'], [3, '3', '16'], [4, '3', '16']] as const) {
    await pull.getByLabel(`Set ${set} reps`, { exact: true }).fill(reps);
    await pull.getByLabel(`Set ${set} kg`, { exact: true }).fill(kg);
  }
  await pull.getByRole('button', { name: 'RPE 9', exact: true }).click();
  await pull.screenshot({ path: 'test-results/aim-pull.png' });
  await pull.locator('button.body').click();
  await expect(page.getByText(/waiting to sync/)).toHaveCount(0);

  await page.getByRole('button', { name: 'About the strength block' }).click();
  await expect(page.getByRole('dialog').getByText('Some sets missed')).toBeVisible();
  await page.getByRole('dialog').locator('table').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'test-results/aim-guide.png' });
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();

  await weekPassed(page, 7);
  await page.getByRole('button', { name: 'Finish week' }).click();
  await expect(page.getByText(/some sets missed/)).toBeVisible();
  await page.screenshot({ path: 'test-results/aim-review.png', fullPage: true });
  await page.getByRole('button', { name: /^Start week 2/ }).click();
  await expect(page.getByText(/Week 2 of/)).toBeVisible();
  await expect(hang).toContainText('+11kg');
  await expect(pull).toContainText('+16kg');
});
