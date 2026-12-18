import { expect, test, type Page } from '@playwright/test';
import { signUp, sql, weekPassed, startToday } from './helpers.ts';

const synced = (page: Page) => expect(page.getByText(/waiting to sync/)).toHaveCount(0);
const query = (email: string) => (q: string) => sql(q.replaceAll('$ME', `(select id from auth.users where email = '${email}')`));
const tick = async (page: Page, ...names: string[]) => { for (const n of names) await page.getByRole('group', { name: 'What do you track?' }).getByRole('button', { name: n, exact: true }).click(); };
const save = (page: Page) => page.getByRole('button', { name: 'Save', exact: true }).click();
const cycle = (email: string) => `select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, false) from auth.users where email = '${email}';
  insert into public.cycles (user_id, name, goal, climbing) select id, 'Winter', 'Goal', 'bouldering' from auth.users where email = '${email}';`;

test('max sets: make, plan, log each set, and see them the next time', async ({ page }) => {
  const email = `max+${Date.now()}@example.com`, mine = query(email);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await signUp(page, email);
  sql(cycle(email));

  // Nothing is ticked in advance, and nothing has to be.
  await page.goto('/#/exercise/new');
  await page.getByLabel('Name', { exact: true }).fill('Max pull-ups');
  await expect(page.getByTestId('ticked')).toHaveText('Nothing to count: you log how hard it was, and a note.');
  await tick(page, 'Sets', 'Reps');
  await expect(page.getByTestId('ticked')).toHaveText('Reps: for each set.');
  await page.getByRole('button', { name: 'Pull', exact: true }).click();
  await page.screenshot({ path: 'test-results/n-form.png', fullPage: true });
  await save(page);
  await expect.poll(() => mine('select tracks from public.exercise_library where user_id = $ME')).toBe('{sets,reps}');

  await page.goto('/#/editor');
  await page.getByRole('button', { name: 'Start from an empty block' }).click();
  await page.getByRole('button', { name: '+ Add exercise' }).click();
  await page.getByRole('button', { name: /^Max pull-ups/ }).click();
  const row = page.locator('[data-ex]', { hasText: 'Max pull-ups' });
  await expect(row).toContainText('3×5');
  await expect(row.getByLabel('kg', { exact: true })).toHaveCount(0); // not ticked
  await expect(row.getByLabel(/Adaptive/)).toBeChecked();
  await row.screenshot({ path: 'test-results/adaptive-plan.png' });
  await row.getByRole('button', { name: 'Max set' }).click();
  await row.getByLabel('One set more').click();
  await row.getByLabel('One set more').click();
  await expect(row).toContainText('5×max · 1× a week · 15 min');
  await expect(row.getByLabel(/Adaptive/)).toHaveCount(0); // nothing to suggest
  await row.screenshot({ path: 'test-results/n-plan-max.png' });
  await startToday(page);
  await page.getByRole('button', { name: 'Start block' }).click();

  // The boxes are there at once; four of the five sets get done.
  const card = page.locator('.card', { hasText: 'Max pull-ups' });
  await expect(card).toContainText('5×max');
  await card.locator('button.body').click();
  await expect(card.getByText('Rest 2 min between sets')).toBeVisible();
  await expect(card.getByRole('note', { name: 'Last log' })).toHaveCount(0); // the first time
  for (const [i, n] of [12, 10, 9, 7].entries()) await card.getByLabel(`Set ${i + 1} reps`).fill(String(n));
  await card.getByRole('button', { name: 'RPE 9', exact: true }).click();
  await expect(card.locator('.means')).toHaveText('Very hard: 1 rep left.');
  await card.screenshot({ path: 'test-results/n-log-max.png' });
  await expect(card.getByRole('button', { name: 'Save', exact: true })).toHaveCount(0); // nothing to save by hand
  await card.locator('button.body').click();
  await expect(card).toContainText('12, 10, 9, 7 reps');
  await expect(card).toContainText('RPE 9');
  await synced(page);
  expect(mine(`select actual_sets || ' ' || actual_reps || ' ' || jsonb_array_length(actual_by_set) from public.logs where user_id = $ME`)).toBe('4 7 4');

  // The same plan next week, with last time's sets on the card.
  await weekPassed(page, 7);
  await page.getByRole('button', { name: 'Finish week' }).click();
  await expect(card.last()).toContainText('you did: 12, 10, 9, 7 reps');
  await expect(card.last()).toContainText('max sets: same plan');
  await page.screenshot({ path: 'test-results/n-review.png', fullPage: true });
  await page.getByRole('button', { name: 'Start week 2' }).click();
  await weekPassed(page);
  await expect(page.getByText(/Week 2 of/)).toBeVisible();
  await expect(card).toContainText('5×max');
  await card.locator('button.body').click();
  await expect(card.getByRole('note', { name: 'Last log' })).toHaveText(/^Last log\s*\d+ \w+\s*12, 10, 9, 7 reps\s*RPE 9$/);
  await card.screenshot({ path: 'test-results/n-last-time.png' });
  // Only the RPE is fine too.
  await card.getByRole('button', { name: 'RPE 8', exact: true }).click();
  await card.locator('button.body').click();
  await expect(card).toContainText('5×max');
  await synced(page);
  // The LogBook shows every set.
  await page.getByRole('button', { name: 'LogBook', exact: true }).click();
  await expect(page.locator('.card', { hasText: '12, 10, 9, 7 reps' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('hangs that differ per set, weight taken off, and the RPE keeps the card open', async ({ page }) => {
  const email = `sets+${Date.now()}@example.com`, mine = query(email);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await signUp(page, email);
  sql(`${cycle(email)}
    insert into public.exercise_library (user_id, name, movement_key, type, grip, tracks) select id, 'Ladder hangs', 'ladder-hangs', 'HANG', 'half_crimp', '{sets,edge,time,weight}' from auth.users where email = '${email}';
    select public.create_program('{"theme":"strength","weeks":4,"exercises":[{"name":"Ladder hangs","movement_key":"ladder-hangs","type":"HANG","grip":"half_crimp","sessions_per_week":2,"target":{"sets":2,"seconds":10,"added_kg":5,"edge_mm":20,"rest_s":180}}]}')`);
  await page.goto('/#/editor');
  await page.reload();
  const row = page.locator('[data-ex]');
  await row.locator('button.body').click();
  await row.getByRole('button', { name: 'Different for each set' }).click();
  await row.getByLabel('Set 1 mm').fill('10');
  await row.getByLabel('Set 2 sec').fill('7');
  await row.getByLabel('Set 2 kg').fill('12.5');
  await row.getByLabel('One set more').click();
  await row.getByLabel('Set 3 kg').fill('5');
  await row.getByRole('button', { name: 'Added: switch to taken off' }).last().click();
  await expect(row).toContainText('10s +5kg @10mm · 7s +12.5kg @20mm · 7s −5kg @20mm');
  await page.getByRole('button', { name: /^Rest: 3 min/ }).click();
  await row.getByLabel('Rest between sets, min').fill('2.5');
  await row.screenshot({ path: 'test-results/n-plan-hangs.png' });
  await page.getByRole('button', { name: 'Save this week' }).click();

  const card = page.locator('.card', { hasText: 'Ladder hangs' });
  await expect(card.first()).toContainText('3 sets · 7–10s');
  await card.first().locator('button.body').click();
  // One tap logs the plan. The card stays open and says what the number means.
  await card.first().getByRole('button', { name: 'RPE 8', exact: true }).click();
  await expect(card.first().locator('.means')).toHaveText('Hard: a little left at the end.');
  await expect(card.first().locator('.rpe')).toHaveText('RPE 8');
  await card.first().getByRole('button', { name: 'RPE 7', exact: true }).click(); // and can be changed
  await expect(card.first().locator('.means')).toHaveText('Fairly hard, still under control.');
  await synced(page);
  await expect.poll(() => mine(`select rpe || ' ' || actual_by_set::text from public.logs where user_id = $ME`)).toBe('7 [{"edge_mm": 10, "seconds": 10, "added_kg": 5}, {"edge_mm": 20, "seconds": 7, "added_kg": 12.5}, {"edge_mm": 20, "seconds": 7, "added_kg": -5}]');

  // The second session shows the first, with its weights and edges; then one number is changed.
  const second = card.last();
  await second.locator('button.body').click();
  await expect(second.getByRole('note', { name: 'Last log' })).toContainText('10s +5kg @10mm · 7s +12.5kg @20mm · 7s −5kg @20mm');
  await second.getByRole('button', { name: 'Numbers & note' }).click();
  await second.getByLabel('Set 2 sec').fill('5');
  await second.getByRole('button', { name: 'RPE 9', exact: true }).click();
  await second.screenshot({ path: 'test-results/n-log-hangs.png' });
  await second.locator('button.body').click();
  await expect(second.locator('.rpe')).toHaveText('RPE 9');
  await expect.poll(() => mine(`select count(*) from public.logs where user_id = $ME`)).toBe('2');
  await page.reload();
  await expect(second).toContainText('3 sets · 5–10s');
  await second.locator('button.body').click();
  await second.getByRole('button', { name: 'Numbers & note' }).click();
  await expect(second.getByLabel('Set 2 sec')).toHaveValue('5');
  await expect(second.getByLabel('Set 3 kg')).toHaveValue('5');
  await expect(second.getByRole('button', { name: 'Taken off: switch to added' })).toHaveCount(1);
  // On the narrowest phone too, nothing sticks out.
  await page.setViewportSize({ width: 320, height: 700 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await second.screenshot({ path: 'test-results/n-narrow.png' });
  expect(errors).toEqual([]);
});

test('other ticks later: logs stay, the sessions to do ask for the new numbers', async ({ page }) => {
  const email = `ticks+${Date.now()}@example.com`, mine = query(email);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await signUp(page, email);
  // From before the ticks: an entry without any.
  sql(`${cycle(email)} select public.create_program('{"theme":"strength","weeks":4,"exercises":[{"name":"Towel hang","movement_key":"towel-hang","type":"REPS","sessions_per_week":2,"target":{"sets":3,"reps":6,"added_kg":4}}]}')`);
  await page.goto('/#/');
  await page.reload();
  const card = page.locator('.card', { hasText: 'Towel hang' });
  await card.first().locator('button.body').click();
  await card.first().getByRole('button', { name: 'RPE 7', exact: true }).click();
  await synced(page);
  await card.first().getByRole('button', { name: 'Edit Towel hang' }).click();
  const ticks = page.getByRole('group', { name: 'What do you track?' });
  await expect(ticks.locator('[aria-pressed=true]')).toHaveText(['Sets', 'Reps', 'Weight']);
  await expect(page.getByRole('status')).toHaveCount(0);
  await tick(page, 'Reps', 'Time', 'Edge size');
  await page.getByLabel('Grip').selectOption('open_hand');
  await expect(page.getByRole('status')).toContainText('Past logs stay the same.');
  await save(page);

  await expect(card.first()).toContainText('3×6 +4kg');
  await expect(card.last()).toContainText('3×10s +4kg @20mm');
  // What the RPE means for a hang comes from its length.
  await card.last().locator('button.body').click();
  await card.last().getByRole('button', { name: 'Numbers & note' }).click();
  await card.last().getByRole('button', { name: 'RPE 8', exact: true }).click();
  await expect(card.last().locator('.means')).toHaveText('Hard: you could have held about 3 s more.');
  await card.last().getByLabel('sec', { exact: true }).fill('5');
  const means = card.last().locator('.means');
  await expect(means).toHaveText('Hard: you could have held about 1 s more.'); // no number first: it's the one tapped
  const centre = (l: import('@playwright/test').Locator) => l.evaluate((e) => { const r = e.getBoundingClientRect(); return r.left + r.width / 2; });
  await expect.poll(async () => Math.abs((await centre(card.last().locator('.mark'))) - (await centre(card.last().getByRole('button', { name: 'RPE 8', exact: true }))))).toBeLessThan(1.5);
  for (const width of [390, 320]) { // on one line, smaller if needed
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(() => means.evaluate((e) => e.getBoundingClientRect().height < 36 && e.scrollWidth <= e.clientWidth)).toBe(true);
  }
  await card.last().getByRole('button', { name: 'RPE 10', exact: true }).click();
  await expect.poll(() => means.evaluate((e) => e.getBoundingClientRect().height < 36)).toBe(true);
  await card.last().getByRole('button', { name: 'RPE 8', exact: true }).click();
  await card.last().screenshot({ path: 'test-results/n-hang-rpe.png' });
  await card.last().locator('button.body').click(); // closed without saving
  expect(mine(`select string_agg(distinct e.grip || ' ' || e.type, ',') from public.exercises e join public.programs p on p.id = e.program_id where p.user_id = $ME`)).toBe('open_hand REPS');
  expect(mine('select count(*) from public.exercise_library where user_id = $ME')).toBe('1');

  // From inside the block as well; Edit week keeps the logged session as it was.
  await page.getByRole('button', { name: 'Edit week' }).click();
  const row = page.locator('[data-ex]');
  await expect(row).toContainText('3×10s +4kg @20mm');
  await row.locator('button.body').click();
  await page.getByRole('button', { name: 'Edit Towel hang' }).click();
  await tick(page, 'Weight');
  await save(page);
  await expect(row).toContainText('3×10s @20mm');
  await expect(row.getByLabel('kg', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Save this week' }).click();
  await expect(card.last()).toContainText('3×10s @20mm');
  await expect(card.first()).toContainText('3×6 +4kg');
  await weekPassed(page, 7);
  await page.getByRole('button', { name: 'Finish week' }).click();
  await expect(card.last()).toContainText('this week: 3×10s @20mm');
  await page.getByRole('button', { name: 'Start week 2' }).click();
  await weekPassed(page);
  await expect(page.getByText('Week 2 of 4')).toBeVisible();
  await expect(card).toHaveCount(2);
  await expect(card.first()).toContainText('3×10s @20mm');
  expect(errors).toEqual([]);
});

test('a run with a distance, and something with nothing to count', async ({ page }) => {
  const email = `run+${Date.now()}@example.com`, mine = query(email);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await signUp(page, email);
  sql(cycle(email));
  await page.goto('/#/editor');
  await page.getByRole('button', { name: 'Start from an empty block' }).click();
  for (const [name, ticks] of [['Trail run', ['Time', 'Distance']], ['Slackline', []]] as const) {
    await page.getByRole('button', { name: '+ Add exercise' }).click();
    await page.getByLabel('Search exercises').fill(name);
    await page.getByRole('button', { name: '+ New exercise' }).click();
    await tick(page, ...ticks);
    await save(page);
  }
  const row = (name: string) => page.locator('[data-ex]', { hasText: name });
  await expect(row('Slackline')).toContainText('1× a week');
  await row('Trail run').locator('button.body').click();
  await expect(row('Trail run').getByLabel(/Adaptive/)).toHaveCount(0); // its target never changes by itself
  await row('Trail run').getByLabel('km', { exact: true }).fill('7.5');
  await expect(row('Trail run')).toContainText('7.5 km in 20 min');
  await row('Trail run').getByRole('button', { name: 'Switch to metres' }).click();
  await expect(row('Trail run').getByLabel('m', { exact: true })).toHaveValue('7500');
  await startToday(page);
  await page.getByRole('button', { name: 'Start block' }).click();
  const card = (name: string) => page.locator('.card', { hasText: name });
  await expect(card('Trail run')).toContainText('7.5 km in 20 min');
  await card('Slackline').locator('button.body').click();
  await card('Slackline').getByRole('button', { name: 'RPE 3', exact: true }).click();
  await expect(card('Slackline').locator('.means')).toHaveText('Easy.');
  await expect(card('Slackline').getByRole('button', { name: 'Add note' })).toBeVisible();
  await synced(page);
  expect(mine(`select rpe || coalesce(actual_sets::text, '-') from public.logs where user_id = $ME`)).toBe('3-');
  expect(errors).toEqual([]);
});
