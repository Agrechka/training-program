import { expect, test, type Page } from '@playwright/test';
import { signUp, sql } from './helpers.ts';

const synced = (page: Page) => expect(page.getByText(/waiting to sync/)).toHaveCount(0);

test('the type is chosen, not assumed, and can be corrected after logging', async ({ page }) => {
  const email = `type+${Date.now()}@example.com`;
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const mine = (q: string) => sql(q.replace('$ME', `(select id from auth.users where email = '${email}')`));
  const choice = (name: string) => page.getByRole('group', { name: 'What do you log?' }).getByRole('button', { name: new RegExp(`^${name}`) });
  const card = page.locator('.card', { hasText: 'Towel hang' });
  await signUp(page, email);

  // Nothing is chosen in advance, and saving without choosing says so.
  await page.goto('/#/exercise/new');
  await page.getByLabel('Name', { exact: true }).fill('Towel hang');
  for (const t of ['Sets and reps', 'Time', 'Hang', 'Climbing session']) await expect(choice(t)).toHaveAttribute('aria-pressed', 'false');
  await page.screenshot({ path: 'test-results/t-new.png' });
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Choose what you log.');
  await expect(choice('Sets and reps')).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: 'test-results/t-missing.png' });
  await choice('Sets and reps').click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect.poll(() => mine('select type from public.exercise_library where user_id = $ME')).toBe('REPS');

  // Twice a week in a block; the first is logged before noticing the mistake.
  sql(`select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, false) from auth.users where email = '${email}';
    insert into public.cycles (user_id, name, goal, climbing) select id, 'Winter', 'Goal', 'bouldering' from auth.users where email = '${email}';
    select public.create_program('{"theme":"strength","weeks":4,"exercises":[{"name":"Towel hang","movement_key":"towel-hang","type":"REPS","sessions_per_week":2,"target":{"sets":3,"reps":6}}]}')`);
  await page.goto('/#/');
  await page.reload();
  await expect(card).toHaveCount(2);
  await card.first().locator('button.body').click();
  await card.first().getByRole('button', { name: 'RPE 7', exact: true }).click();
  await synced(page);
  await card.first().locator('button.body').click();
  await card.first().getByRole('button', { name: 'Edit Towel hang' }).click();
  await expect(choice('Sets and reps')).toHaveAttribute('aria-pressed', 'true');
  await choice('Hang').click();
  await page.getByLabel('Grip').selectOption('open_hand');
  await expect(page.getByRole('status')).toHaveText('Past logs stay the same. Your next sessions default to 5×10s @20mm. Change that in Edit week.');
  await page.screenshot({ path: 'test-results/t-edit.png' });
  await page.getByRole('button', { name: 'Save', exact: true }).click();

  // The logged session keeps its numbers, the other one is a hang.
  await expect(card.first()).toContainText('3×6');
  await expect(card.last()).toContainText('5×10s @20mm');
  await page.screenshot({ path: 'test-results/t-week.png' });

  // Edit week starts from the hang's numbers, and saving them leaves the log alone.
  await page.getByRole('button', { name: 'Edit week' }).click();
  const row = page.locator('[data-ex]', { hasText: 'Towel hang' });
  await row.locator('button.body').click();
  await row.getByLabel('mm').fill('15');
  await row.getByLabel('kg').fill('5'); // hangs take added weight
  // Corrected again from inside the block: only the grip, so the numbers stay.
  await page.getByRole('button', { name: 'Edit Towel hang' }).click();
  await page.getByLabel('Grip').selectOption('half_crimp');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(row).toContainText('5×10s +5kg @15mm');
  await page.getByRole('button', { name: 'Save this week' }).click();
  await expect(card.last()).toContainText('5×10s +5kg @15mm');
  await card.last().locator('button.body').click();
  await card.last().getByRole('button', { name: 'Numbers & note' }).click();
  await expect(card.last().getByLabel('kg')).toHaveValue('5');
  await card.last().scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'test-results/t-hang-log.png' });
  await card.last().locator('button.body').click();
  await expect(card.first()).toContainText('3×6');

  // Clearing the wrong log lets it be logged as a hang.
  await card.first().locator('button.body').click();
  await card.first().getByRole('button', { name: 'Clear' }).click();
  await expect(card.first()).toContainText('5×10s');
  await card.first().locator('button.body').click();
  await card.first().getByRole('button', { name: 'Numbers & note' }).click();
  await expect(card.first().getByLabel('mm', { exact: true })).toBeVisible();
  await card.first().getByRole('button', { name: 'RPE 8', exact: true }).click();
  await card.first().getByRole('button', { name: 'Save', exact: true }).click();
  await synced(page);

  // The review and the next week use the new type.
  await page.getByRole('button', { name: 'Finish week' }).click();
  await expect(card.last()).toContainText('this week: 5×10s');
  await page.getByRole('button', { name: 'Start week 2' }).click();
  await expect(page.getByText('Week 2 of 4')).toBeVisible();
  expect(mine(`select string_agg(distinct w.type, ',') from public.week_items w join public.programs p on p.id = w.program_id where p.user_id = $ME`)).toBe('HANG');
  expect(mine('select count(*) from public.exercise_library where user_id = $ME')).toBe('1');
  expect(errors).toEqual([]);
});

test('a week where everything was logged with the wrong type still leads to the next one', async ({ page }) => {
  const email = `type2+${Date.now()}@example.com`;
  await signUp(page, email);
  sql(`select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, false) from auth.users where email = '${email}';
    insert into public.cycles (user_id, name, goal, climbing) select id, 'Winter', 'Goal', 'bouldering' from auth.users where email = '${email}';
    select public.create_program('{"theme":"strength","weeks":4,"exercises":[{"name":"Wall sit","movement_key":"wall-sit","type":"REPS","target":{"sets":3,"reps":6}}]}')`);
  await page.reload();
  const card = page.locator('.card', { hasText: 'Wall sit' });
  await card.locator('button.body').click();
  await card.getByRole('button', { name: 'RPE 7', exact: true }).click();
  await synced(page);
  await card.locator('button.body').click();
  await card.getByRole('button', { name: 'Edit Wall sit' }).click();
  await page.getByRole('button', { name: /^Time/ }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(card).toContainText('3×6');
  // Nothing is left to do this week: Edit week sets where next week starts.
  await page.getByRole('button', { name: 'Edit week' }).click();
  const row = page.locator('[data-ex]', { hasText: 'Wall sit' });
  await row.locator('button.body').click();
  await row.getByLabel('min', { exact: true }).fill('5');
  await page.getByRole('button', { name: 'Save this week' }).click();
  await page.getByRole('button', { name: 'Finish week' }).click();
  await expect(card.last()).toContainText('this week: 5 min');
  await page.getByRole('button', { name: 'Start week 2' }).click();
  await expect(page.getByText('Week 2 of 4')).toBeVisible();
  await expect(card).toContainText('5 min');
});
