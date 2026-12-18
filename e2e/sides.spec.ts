import { expect, test, type Page } from '@playwright/test';
import { befriend, signUp, sql, startToday } from './helpers.ts';

const synced = (page: Page) => expect(page.getByText(/waiting to sync/)).toHaveCount(0);
const query = (email: string) => (q: string) => sql(q.replaceAll('$ME', `(select id from auth.users where email = '${email}')`));
const cycle = (email: string) => `select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, false) from auth.users where email = '${email}';
  insert into public.cycles (user_id, name, goal, climbing) select id, 'Winter', 'Goal', 'bouldering' from auth.users where email = '${email}';`;
const narrow = async (page: Page) => {
  await page.setViewportSize({ width: 320, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.setViewportSize({ width: 390, height: 800 });
};

test('each side: make it, plan it, log left and right, and read them back', async ({ page }) => {
  const email = `sides+${Date.now()}@example.com`, mine = query(email);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await signUp(page, email);
  sql(cycle(email));

  // Offered with sets only, and leaves with them.
  await page.goto('/#/exercise/new');
  await page.getByLabel('Name', { exact: true }).fill('My split squats');
  const ticks = page.getByRole('group', { name: 'What do you track?' }), each = page.getByLabel(/Each side/);
  await expect(each).toHaveCount(0);
  for (const t of ['Sets', 'Reps', 'Weight']) await ticks.getByRole('button', { name: t, exact: true }).click();
  await each.check();
  await expect(page.getByTestId('ticked')).toHaveText('Reps, weight: for each set, on each side.');
  await page.screenshot({ path: 'test-results/s-form.png', fullPage: true });
  await ticks.getByRole('button', { name: 'Sets', exact: true }).click();
  await ticks.getByRole('button', { name: 'Sets', exact: true }).click();
  await expect(each).not.toBeChecked();
  await each.check();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect.poll(() => mine('select tracks from public.exercise_library where user_id = $ME')).toBe('{sets,reps,weight,sides}');

  await page.goto('/#/editor');
  await page.getByRole('button', { name: 'Start from an empty block' }).click();
  await page.getByRole('button', { name: '+ Add exercise' }).click();
  await page.getByRole('button', { name: /^My split squats/ }).click();
  const row = page.locator('[data-ex]');
  await expect(row).toContainText('3×5 per side');
  await expect(row.getByRole('button', { name: 'Rest: 2 min' })).toBeVisible(); // the rest says the same as without sides
  // Planned differently for each side.
  await row.getByRole('button', { name: 'Different for each side' }).click();
  await row.getByLabel('Right kg', { exact: true }).fill('5');
  await expect(row).toContainText('L 3×5 · R 3×5 +5kg');
  await row.screenshot({ path: 'test-results/s-plan.png' });
  await row.getByRole('button', { name: 'Same on both sides' }).click();
  await expect(row).toContainText('3×5 per side');
  await row.getByRole('button', { name: '1× a week', exact: true }).click();
  await row.getByLabel('Times a week').fill('4');
  await startToday(page);
  await page.getByRole('button', { name: 'Start block' }).click();

  const cards = page.locator('.card', { hasText: 'My split squats' });
  await expect(cards).toHaveCount(4);
  const open = async (i: number) => { await cards.nth(i).locator('button.body').click(); await cards.nth(i).getByRole('button', { name: 'Numbers & note' }).click(); return cards.nth(i); };
  const rpe = (c: ReturnType<typeof cards.nth>) => c.getByRole('button', { name: 'RPE 8', exact: true }).click();

  // 1. The same on both: one tap, as without sides.
  await cards.nth(0).locator('button.body').click();
  await rpe(cards.nth(0));
  await cards.nth(0).locator('button.body').click();
  await expect(cards.nth(0)).toContainText('3×5 per side');

  // 2. The right side did less.
  let c = await open(1);
  await c.getByRole('button', { name: 'Different for each side' }).click();
  await c.getByLabel('Right reps', { exact: true }).fill('4');
  await rpe(c);
  await c.screenshot({ path: 'test-results/s-log.png' });
  await c.locator('button.body').click();
  await expect(c).toContainText('L 3×5 · R 3×4');

  // 3. No way to choose one side only. With a side left empty, the log says so, and its boxes are still there.
  c = await open(2);
  await c.getByRole('button', { name: 'Different for each side' }).click();
  await expect(c.getByRole('button', { name: /^Only/ })).toHaveCount(0);
  await c.getByLabel('Right reps', { exact: true }).fill('');
  await c.getByLabel('Right kg', { exact: true }).fill('');
  await rpe(c);
  await c.locator('button.body').click();
  await expect(c).toContainText('Left only: 3×5');

  // 4. Sides and sets differ; the right did one set less.
  c = await open(3);
  await c.getByRole('button', { name: 'Different for each side' }).click();
  await c.getByRole('button', { name: 'Different for each set' }).click();
  await c.getByLabel('Left, set 2 kg').fill('10');
  await c.getByLabel('Right, set 2 reps').fill('3');
  await c.getByLabel('Right, set 3 reps').fill('');
  await c.getByLabel('Right, set 3 kg').fill('');
  await rpe(c);
  await narrow(page);
  await c.screenshot({ path: 'test-results/s-both.png' });
  await c.locator('button.body').click();
  await expect(c).toContainText('3 sets per side · 3–5 reps');
  await synced(page);
  expect(mine(`select string_agg(concat_ws(' ', actual_each_side, actual_sets, actual_reps, jsonb_array_length(actual_by_set)), ', ' order by l.logged_at, w.session_no)
    from public.logs l join public.week_items w on w.id = l.week_item_id where l.user_id = $ME`)).toBe('t 3 5, t 3 4 6, t 3 5 3, t 2 3 5');

  // Still there after reloading, the missing set as empty boxes.
  await page.reload();
  c = await open(2);
  await expect(c.getByLabel('Left reps', { exact: true })).toHaveValue('5');
  await expect(c.getByLabel('Right reps', { exact: true })).toHaveValue('');
  await c.locator('button.body').click();
  c = await open(3);
  await expect(c.getByLabel('Left, set 2 kg')).toHaveValue('10');
  await expect(c.getByLabel('Right, set 3 reps')).toHaveValue('');
  await page.getByRole('button', { name: 'LogBook', exact: true }).click();
  await expect(page.getByText('L 3×5 · R 3×4').first()).toBeVisible();
  await expect(page.getByText('Left only: 3×5').first()).toBeVisible();
  await page.screenshot({ path: 'test-results/s-logbook.png', fullPage: true });
  expect(errors).toEqual([]);
});

test('a recommended one-arm exercise of a block from before: per side from the next log, and a friend sees it', async ({ page, browser }) => {
  const email = `arm+${Date.now()}@example.com`, pal = `pal+${Date.now()}@example.com`, mine = query(email);
  await signUp(page, email);
  sql(`${cycle(email)} select public.create_program('{"theme":"strength","weeks":4,"exercises":[
    {"name":"Bulgarian split squats","movement_key":"bulgarian-split-squat","type":"REPS","target":{"sets":3,"reps":8}}]}')`);
  await page.reload();
  const card = page.locator('.card', { hasText: 'Bulgarian split squats' });
  await expect(card).toContainText('3×8 per side');
  await card.locator('button.body').click();
  await card.getByRole('button', { name: 'Numbers & note' }).click();
  await card.getByRole('button', { name: 'Different for each side' }).click();
  await card.getByRole('button', { name: 'Different for each set' }).click();
  await card.getByLabel('Right, set 3 reps').fill('6');
  await card.getByRole('button', { name: 'RPE 8', exact: true }).click();
  await card.screenshot({ path: 'test-results/s-recommended.png' });
  await card.locator('button.body').click();
  await synced(page);
  await expect.poll(() => mine('select actual_each_side from public.logs where user_id = $ME')).toBe('t');

  const other = await (await browser.newContext()).newPage();
  await signUp(other, pal);
  befriend(email, pal);
  await other.goto('/#/friends');
  await other.reload();
  await other.getByRole('button', { name: 'Bulgarian split squats' }).click();
  await expect(other.getByText('L 3×8 · R 8, 8, 6 reps')).toBeVisible();
  await other.screenshot({ path: 'test-results/s-feed.png' });
});

test('an exercise usually done with both arms: no difference until it is split', async ({ page }) => {
  const email = `split+${Date.now()}@example.com`, mine = query(email);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await signUp(page, email);
  sql(`${cycle(email)} select public.create_program('{"theme":"strength","weeks":4,"exercises":[
    {"name":"Lock-offs at 90°","movement_key":"lock-off-90","type":"TIMED","coach_enabled":false,"sessions_per_week":2,"target":{"sets":4,"seconds":10}},
    {"name":"Weighted pull-ups","movement_key":"weighted-pullup","type":"REPS","target":{"sets":4,"reps":3,"added_kg":0}}]}')`);
  await page.reload();
  const cards = page.locator('.card', { hasText: 'Lock-offs' }), c = cards.first();
  await expect(c).toContainText('4×10s');
  await expect(c).not.toContainText('side');
  await c.locator('button.body').click();
  await c.getByRole('button', { name: 'Numbers & note' }).click();
  // Opening left and right doesn't log anything, and can be taken back.
  await c.getByRole('button', { name: 'Different for each side' }).click();
  await page.waitForTimeout(1200);
  await expect(c.locator('.rpe')).toHaveCount(0);
  await c.getByRole('button', { name: 'Same on both sides' }).click();
  await expect(c.getByLabel('sec', { exact: true })).toHaveValue('10');
  await c.getByRole('button', { name: 'Different for each side' }).click();
  await c.getByLabel('Right sec', { exact: true }).fill('8');
  await c.getByRole('button', { name: 'RPE 8', exact: true }).click();
  await c.screenshot({ path: 'test-results/s-split.png' });
  await c.locator('button.body').click();
  await expect(c).toContainText('L 4×10s · R 4×8s');
  await expect(cards.last()).not.toContainText('side'); // only this log
  await synced(page);
  await expect.poll(() => mine('select actual_each_side from public.logs where user_id = $ME')).toBe('t');
  // And back, in a log already saved.
  await c.locator('button.body').click();
  await c.getByRole('button', { name: 'Numbers & note' }).click();
  await c.getByRole('button', { name: 'Same on both sides' }).click();
  await c.locator('button.body').click();
  await expect(c).toContainText('4×10s');
  await synced(page);
  await expect.poll(() => mine('select actual_each_side from public.logs where user_id = $ME')).toBe('f');
  const pull = page.locator('.card', { hasText: 'Weighted pull-ups' });
  await pull.locator('button.body').click();
  await pull.getByRole('button', { name: 'Numbers & note' }).click();
  await expect(pull.getByRole('button', { name: 'Different for each side' })).toHaveCount(0);

  // Planned one arm at a time from now on, the same number on both.
  await page.getByRole('button', { name: 'Edit week' }).click();
  const row = page.locator('[data-ex]', { hasText: 'Lock-offs' });
  await row.locator('button.body').click();
  await row.getByRole('button', { name: 'Different for each side' }).click();
  await page.getByRole('button', { name: 'Save this week' }).click();
  await expect(cards.last()).toContainText('4×10s per side');
  expect(errors).toEqual([]);
});
