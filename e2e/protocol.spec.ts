import { expect, test } from '@playwright/test';
import { createProgram, endBlock, signUp, signUpWithBlock, sql } from './helpers.ts';

test('start a protocol, adjust it, and go on to the next phase', async ({ page }) => {
  const email = `proto+${Date.now()}@example.com`;
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await signUp(page, email);
  await createProgram(page, 'Mix', 'Hang +20 kg');
  await page.screenshot({ path: 'test-results/p-start.png' });
  await expect(page.getByRole('button', { name: 'General fitness', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Strength', exact: true }).click();

  const names = () => page.locator('.card strong').allInnerTexts();
  await expect.poll(names).toContain('Half-crimp max dead hangs');
  const first = await names();
  expect(first).toEqual(expect.arrayContaining(['Open-hand max dead hangs', 'Limit bouldering', 'Limit sport climbing', 'Weighted pull-ups']));
  const limit = page.locator('.card', { hasText: 'Limit bouldering' });
  await expect(limit).toContainText('A few very hard problems, with long rests.');
  await limit.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'test-results/p-strength.png', fullPage: true });
  await limit.locator('button.body').click();
  await expect(limit).toContainText('Rest 3–5 min between tries.');

  // How long it takes: each exercise, and the week.
  await expect(limit).toContainText('1 h 35');
  await expect(page.locator('.card', { hasText: 'Mobility' })).toContainText('15 min · 2× a week');
  const total = page.getByRole('heading', { name: /^Exercises/ });
  await expect(total).toContainText(/1[2-9] a week · \d h( \d\d)? · about (\d+ min|\d h( \d\d)?) per day$/);
  for (const width of [320, 390]) { // on one line, even on a small phone
    await page.setViewportSize({ width, height: 800 });
    expect((await total.boundingBox())!.height).toBeLessThan(32);
  }
  const normal = await total.innerText();
  await page.locator('.card', { hasText: 'Mobility' }).locator('button.body').click();
  await page.locator('.card', { hasText: 'Mobility' }).getByLabel('min', { exact: true }).fill('60');
  await expect(total).not.toHaveText(normal);
  await page.locator('.card', { hasText: 'Mobility' }).getByLabel('min', { exact: true }).fill('15');
  await expect(total).toHaveText(normal);
  await total.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'test-results/t-block.png' });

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
  await page.getByRole('button', { name: 'Remove Limit sport climbing' }).click();
  await page.getByRole('button', { name: 'Remove', exact: true }).click(); // asks first
  await slider.fill('4');
  await expect.poll(names).not.toContain('Open-hand max dead hangs'); // fewer hangs with more climbing
  expect(await names()).not.toContain('Limit sport climbing'); // what I removed stays out
  await slider.fill('3');
  await expect.poll(names).toContain('Open-hand max dead hangs');
  first.splice(0, first.length, ...(await names()));

  // My own weight and my own addition survive a shuffle; the random picks change.
  const pull = page.locator('.card').nth(first.indexOf('Weighted pull-ups'));
  await pull.locator('button.body').click();
  await pull.getByLabel('kg', { exact: true }).fill('20');
  await page.getByRole('button', { name: '+ Add exercise' }).click();
  await page.getByLabel('Search exercises').fill('Finger rolls');
  await page.getByRole('button', { name: '+ New exercise' }).click();
  await expect(page.getByLabel('Name')).toHaveValue('Finger rolls');
  for (const name of ['Sets', 'Reps', 'Weight']) await page.getByRole('button', { name, exact: true }).click();
  // What it trains decides the swaps; the form says which.
  await expect(page.getByRole('button', { name: 'Strength', exact: true })).toHaveCount(0); // no phase to fill in
  await page.getByRole('group', { name: 'What does it train?' }).getByRole('button', { name: 'Legs' }).click();
  await expect(page.getByText('Can be swapped with Pistol squats, Single-leg deadlifts, Hamstring curls and 5 more.')).toBeVisible();
  await page.screenshot({ path: 'test-results/p-trains.png', fullPage: true });
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('[data-ex]', { hasText: 'Finger rolls' })).toBeVisible();
  // Each exercise with alternatives can be swapped on its own; main ones can't.
  await expect(page.getByRole('button', { name: 'Swap Weighted pull-ups for another' })).toHaveCount(0);
  const LEGS = ['Pistol squats', 'Single-leg deadlifts', 'Hamstring curls', 'Single-leg hamstring bridges', 'Bulgarian split squats', 'Step-ups', 'Cossack squats', 'Single-leg calf raises'];
  const at = first.findIndex((n) => LEGS.includes(n));
  await page.getByRole('button', { name: `Swap ${first[at]} for another` }).click();
  const next = LEGS[(LEGS.indexOf(first[at]) + 1) % LEGS.length];
  await expect.poll(names).toEqual(first.flatMap((n, i) => (n === 'Mobility' ? ['Finger rolls', n] : [i === at ? next : n]))); // mine is tagged legs: before mobility
  await page.getByRole('button', { name: `Swap ${next} for another` }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'test-results/p-swap.png' });
  await slider.fill('2');
  await expect.poll(climbs).toBe(1); // sport climbing was removed
  expect(await names()).toContain(next); // the slider keeps it
  await slider.fill('3');
  await expect.poll(climbs).toBe(2);
  const second = await names();
  expect(second).toContain('Finger rolls');
  expect(second).toHaveLength(first.length + 1);
  await expect(page.locator('.card', { hasText: 'Weighted pull-ups' })).toContainText('4×3 +20kg');

  await page.getByRole('button', { name: 'Start block' }).click();
  await expect(page.getByText('Week 1 of 4')).toBeVisible();
  await page.screenshot({ path: 'test-results/p-week.png' });
  await page.locator('.card', { hasText: 'Limit bouldering' }).first().locator('button.body').click();
  await expect(page.getByText(/RPE 9 · 3–4 problems/)).toBeVisible();

  // End it early: the next phase is ready, with my weight. Earlier phases are closed.
  await page.getByRole('button', { name: 'Edit week' }).click();
  await page.getByRole('button', { name: 'Delete block' }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'test-results/p-danger.png' });
  await page.getByRole('button', { name: '‹ Back' }).click();
  await endBlock(page);
  await expect(page.getByText('Winter 2027')).toBeVisible();
  await page.screenshot({ path: 'test-results/p-cycle.png' });
  await page.getByRole('button', { name: 'Create a power block' }).click();
  await expect(page.getByRole('button', { name: 'Power', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'General fitness' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Strength', exact: true })).toBeEnabled(); // again is fine
  const campus = async () => (await names()).some((n) => n.startsWith('Campus'));
  await expect.poll(campus).toBe(true);
  expect(await names()).not.toContain('Finger rolls');
  await page.getByRole('button', { name: 'Power endurance' }).click();
  await expect.poll(names).toContain('Bouldering 4×4s');
  const pe = await names();
  expect(pe).toContain('Back-to-back routes');
  expect(await campus()).toBe(false);
  await expect(page.locator('.card', { hasText: 'Weighted pull-ups' })).toContainText('2×3 +20kg');
  expect(errors).toEqual([]);
});

test('bouldering skips power endurance, keeps my names and weights, and ends after performance', async ({ page }) => {
  const email = `switch+${Date.now()}@example.com`;
  await signUpWithBlock(page, email, 'Old goal');
  const phase = (name: string) => expect(page.getByRole('button', { name, exact: true })).toHaveAttribute('aria-pressed', 'true');
  await endBlock(page);
  // Strength again is allowed, and so is skipping ahead; going back isn't.
  for (const p of ['strength', 'power', 'power endurance', 'performance'])
    await expect(page.getByRole('button', { name: `Create a ${p} block` })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Create a general fitness block' })).toBeDisabled();
  await page.getByRole('button', { name: 'Create a strength block' }).click();
  await phase('Strength');
  await page.getByRole('button', { name: 'Start block' }).click();
  await endBlock(page);
  await expect(page.getByText('done 2×')).toBeVisible();
  await page.getByRole('button', { name: 'Create a power block' }).click();
  await phase('Power');
  await expect(page.getByRole('button', { name: 'Power endurance (optional)' })).toBeEnabled();
  await expect(page.locator('[data-ex]', { hasText: 'Max hangs' }).or(page.locator('[data-ex]', { hasText: 'Open-hand' }))).toBeVisible();
  await page.getByRole('button', { name: 'Start block' }).click();
  await expect(page.getByText('Week 1 of 4')).toBeVisible();

  // Deleting a block brings its phase back; ending it doesn't.
  await endBlock(page, 'Delete block');
  await page.getByRole('button', { name: 'Create a power block' }).click();
  await page.getByRole('button', { name: 'Start block' }).click();
  await endBlock(page);
  await page.getByRole('button', { name: 'Create a performance block' }).click();
  await page.getByRole('button', { name: 'Start block' }).click();
  await endBlock(page);
  await expect(page.getByText('Did you reach your goal?')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Create a performance block' })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Create a power block' })).toBeDisabled();
  await page.getByRole('button', { name: 'End training program' }).click();
  await page.getByRole('button', { name: 'Yes, end training program' }).click();

  // A new one starts from the first phase, with my own names and weights.
  await createProgram(page, 'Bouldering', 'New goal');
  await phase('General fitness');
  await page.getByRole('button', { name: 'Strength', exact: true }).click();
  await expect(page.locator('.card').first()).toContainText('Limit bouldering'); // climbing first
  const hang = page.locator('.card', { hasText: 'Max hangs' });
  await expect(hang).toContainText('3×3×7s +10kg @20mm · 1× a week');
  await page.getByRole('button', { name: 'Start block' }).click();
  await page.locator('.card', { hasText: 'Max hangs' }).locator('button.body').click();
  await expect(page.getByText(/RPE 8 · 3 sets of 3 hangs/)).toBeVisible();
});

test('edit the training program, then delete it and start from zero', async ({ page }) => {
  const email = `zero+${Date.now()}@example.com`;
  await signUpWithBlock(page, email, 'First goal');
  await page.locator('.card').first().locator('button.body').click();
  await page.locator('.card').first().getByRole('button', { name: 'RPE 8', exact: true }).click();
  await page.getByRole('button', { name: 'Training program Winter' }).click();
  await page.getByLabel('Final goal').fill('Better goal');
  await page.screenshot({ path: 'test-results/p-program.png', fullPage: true });
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('button', { name: 'Training program Winter' }).click();
  await expect(page.getByLabel('Final goal')).toHaveValue('Better goal');
  await page.getByRole('button', { name: 'Delete training program' }).click();
  await page.getByRole('button', { name: 'Yes, delete training program' }).click();
  await expect(page.getByRole('button', { name: 'Create a training program' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Create a training program' })).toBeVisible();
  expect(sql(`select (select count(*) from public.cycles c where c.user_id = u.id) + (select count(*) from public.programs p where p.user_id = u.id)
    + (select count(*) from public.logs l where l.user_id = u.id) from auth.users u where u.email = '${email}'`)).toBe('0');
});

test('an exercise I made can be swapped in and out of a block', async ({ page }) => {
  await signUp(page, `swap+${Date.now()}@example.com`);
  await page.getByRole('button', { name: 'Exercises' }).click();
  await page.getByRole('button', { name: '+ New exercise' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Shrimp squats');
  for (const name of ['Sets', 'Reps', 'Weight']) await page.getByRole('button', { name, exact: true }).click();
  await page.getByRole('button', { name: 'Legs', exact: true }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('.card', { hasText: 'Shrimp squats' })).toBeVisible();

  await page.goto('/#/');
  await createProgram(page, 'Bouldering', 'Goal');
  await page.getByRole('button', { name: 'Strength', exact: true }).click();
  const list = page.locator('[data-ex] .text strong');
  await expect(list.filter({ hasText: 'Max' }).or(list.filter({ hasText: 'max' })).first()).toBeVisible();
  const names = () => list.allTextContents();
  const LEGS = ['Pistol squats', 'Single-leg deadlifts', 'Hamstring curls', 'Single-leg hamstring bridges', 'Bulgarian split squats', 'Step-ups', 'Cossack squats', 'Single-leg calf raises'];
  await expect.poll(async () => (await names()).filter((n) => LEGS.includes(n)).length).toBe(1);
  const before = await names();
  const at = before.findIndex((n) => LEGS.includes(n));
  for (let i = 0; i < LEGS.length && (await names())[at] !== 'Shrimp squats'; i++) {
    const now = (await names())[at];
    await page.getByRole('button', { name: `Swap ${now} for another` }).click();
    await expect.poll(async () => (await names())[at]).not.toBe(now);
  }
  const mine = before.map((n, i) => (i === at ? 'Shrimp squats' : n));
  expect(await names()).toEqual(mine);
  await page.getByRole('button', { name: 'Swap Shrimp squats for another' }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'test-results/p-own-swap.png' });

  // More climbing and back: it keeps its place, and the exercise it replaced doesn't return.
  const slider = page.getByLabel('Climbing');
  await slider.fill('2');
  await expect.poll(async () => (await names()).length).toBeGreaterThan(mine.length);
  expect((await names()).filter((n) => n === 'Shrimp squats')).toHaveLength(1);
  await slider.fill('3');
  await expect.poll(names).toEqual(mine);

  await page.getByRole('button', { name: 'Swap Shrimp squats for another' }).click();
  await expect.poll(async () => LEGS.includes((await names())[at])).toBe(true);
  await page.getByRole('button', { name: 'Start block' }).click();
  await expect(page.getByText('Week 1 of 4')).toBeVisible();
});

test('a custom block: starts empty, has its own name, fits anywhere; phases still never go back', async ({ page }) => {
  const email = `custom+${Date.now()}@example.com`;
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await signUp(page, email);
  await createProgram(page, 'Bouldering', 'Goal');
  await page.getByRole('button', { name: 'Power', exact: true }).click();
  await page.getByRole('button', { name: 'Start block' }).click();
  await endBlock(page);

  // After power: strength is closed, custom is open.
  await expect(page.getByRole('button', { name: 'Create a strength block' })).toBeDisabled();
  await page.screenshot({ path: 'test-results/custom-choose.png', fullPage: true });
  await page.getByRole('button', { name: 'Create a custom block' }).click();
  await expect(page.getByRole('button', { name: 'Custom', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-ex]')).toHaveCount(0); // a clean week
  await expect(page.getByRole('button', { name: 'Copy my last block' })).toBeVisible();
  await page.getByLabel('Name of the block').fill('Trip to Spain');
  await page.getByRole('button', { name: 'About the custom block' }).click();
  await expect(page.getByRole('dialog')).toContainText('Complete flexibility');
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Start block' }).click();
  await expect(page.getByText('Add at least one exercise.')).toBeVisible();
  await page.getByRole('button', { name: '+ Add exercise' }).click();
  await page.getByLabel('Search exercises').fill('Board session');
  await page.getByRole('button', { name: /^Board session/ }).click();
  await expect(page.getByRole('heading', { name: /^Exercises/ })).toContainText(/1 a week · .+ · about \d+ min per day$/);
  await page.screenshot({ path: 'test-results/custom-new.png', fullPage: true });
  await page.getByRole('button', { name: 'Start block' }).click();

  const card = page.locator('section').first();
  await expect(card.getByRole('heading', { name: 'Trip to Spain' })).toBeVisible();
  await card.screenshot({ path: 'test-results/custom-week.png' });
  expect(sql(`select p.theme || ' ' || p.name from public.programs p join auth.users u on u.id = p.user_id where u.email = '${email}' and p.status = 'active'`)).toBe('custom Trip to Spain');

  // Renamed in Edit week.
  await page.getByRole('button', { name: 'Edit week' }).click();
  await expect(page.getByLabel('Name of the block')).toHaveValue('Trip to Spain');
  await page.getByLabel('Name of the block').fill('Spain');
  await page.getByRole('button', { name: 'Save this week' }).click();
  await expect(card.getByRole('heading', { name: 'Spain', exact: true })).toBeVisible();

  // After it, power is still open and strength still closed.
  await endBlock(page);
  await expect(page.getByRole('button', { name: 'Create a power block' })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Create a strength block' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Create a custom block' })).toContainText('Spain');
  await page.goto('/#/logbook/programs');
  await expect(page.getByText('Spain', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
