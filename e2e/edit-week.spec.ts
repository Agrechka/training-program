import { expect, test } from '@playwright/test';
import { createProgram, signUp, sql, weekPassed, startToday, finishWeek } from './helpers.ts';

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
  await startToday(page);
  await page.getByRole('button', { name: 'Start block' }).click();
  await expect(page.getByText('12 exercises left', { exact: true })).toBeVisible();

  // Log the open-hand hangs, then edit the week.
  await card('Open-hand').locator('button.body').click();
  await card('Open-hand').getByRole('button', { name: 'RPE 8', exact: true }).click();
  await expect(page.getByText('11 exercises left', { exact: true })).toBeVisible();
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
  await card('Mobility').getByLabel('Times a week').fill('10'); // more than once a day: up to 35 a week
  // As if last week's review had raised it: a weight typed by hand drops that reason.
  mine(`update public.week_items w set reason = 'RPE 8: +1 kg' from public.exercises e where e.id = w.exercise_id and e.name = 'Weighted pull-ups' and e.program_id in (select id from public.programs where user_id = $ME)`);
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

  // 12 − 3 limit + 8 mobility + campus + wrist curls
  await expect(page.getByText('18 exercises left', { exact: true })).toBeVisible();
  await expect(card('Limit bouldering')).toHaveCount(0);
  await expect(card('Mobility')).toHaveCount(10);
  await expect(card('Weighted pull-ups')).toContainText('+22kg');
  expect(mine(`select count(*) from public.week_items w join public.exercises e on e.id = w.exercise_id where e.name = 'Weighted pull-ups' and w.reason is not null and e.program_id in (select id from public.programs where user_id = $ME)`)).toBe('0');
  await card('Campus ladders').locator('button.body').click();
  await expect(card('Campus ladders').getByText(/RPE 8 · 4 sets of 1 ladder/)).toBeVisible();

  // The next week carries the changes on, and the protocol itself is untouched.
  await weekPassed(page, 7);
  await finishWeek(page);
  await expect(card('Wrist curls').last()).toContainText('this week');
  await expect(card('Limit bouldering')).toHaveCount(0);
  await page.getByRole('button', { name: 'Start week 2' }).click();
  await weekPassed(page);
  await expect(page.getByText('Week 2 of 4')).toBeVisible();
  await expect(page.getByText('19 exercises left', { exact: true })).toBeVisible();

  // Removing in week 2 keeps week 1 and its log.
  await page.getByRole('button', { name: 'Edit week' }).click();
  await page.getByRole('button', { name: /^Remove Open-hand/ }).click();
  await card('Open-hand').getByRole('button', { name: 'Remove', exact: true }).click();
  await page.getByRole('button', { name: 'Save this week' }).click();
  await expect(page.getByText('18 exercises left', { exact: true })).toBeVisible();
  expect(mine(`select count(*) from public.logs where user_id = $ME and done`)).toBe('1'); // and week 1's others, skipped when it was finished
  expect(errors).toEqual([]);
});

test('an exercise of the running week can be swapped, and keeps its days', async ({ page }) => {
  const email = `swapweek+${Date.now()}@example.com`;
  await signUp(page, email);
  sql(`select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, false) from auth.users where email = '${email}';
    insert into public.cycles (user_id, name, goal, climbing) select id, 'Winter', 'Goal', 'bouldering' from auth.users where email = '${email}';
    select public.create_program('{"theme":"strength","weeks":4,"exercises":[{"name":"Weighted pull-ups","movement_key":"weighted-pullup","type":"REPS","target":{"sets":3,"reps":3,"added_kg":18}},
      {"name":"Pistol squats","movement_key":"pistol-squat","type":"REPS","sessions_per_week":2,"target":{"sets":3,"reps":5,"added_kg":0}}]}')`);
  const name = 'Pistol squats';
  const mine = (q: string) => sql(q.replaceAll('$P', `(select p.id from public.programs p join auth.users u on u.id = p.user_id where u.email = '${email}')`));
  mine(`update public.week_items set day = 2 * session_no where program_id = $P and exercise_id = (select id from public.exercises where program_id = $P and name = '${name}')`);
  // The week started 6 days ago, so each planned day has come and can be logged below (a later day can't: report e3bbf859).
  mine(`update public.programs set start_date = current_date - 6 where id = $P`);
  const days = () => mine(`select string_agg(e.name || ' ' || coalesce(w.day::text, '-'), ', ' order by w.session_no) from public.week_items w join public.exercises e on e.id = w.exercise_id where w.program_id = $P and w.day is not null`);
  const planned = days();
  expect(planned).toBe('Pistol squats 2, Pistol squats 4');
  await page.goto('/#/');
  await page.reload();
  await page.getByRole('button', { name: 'Edit week' }).click();
  const list = page.locator('[data-ex] .text strong'), names = () => list.allTextContents();
  await expect(list.first()).toBeVisible();
  const before = await names(), at = before.indexOf(name);
  await page.screenshot({ path: 'test-results/swap-week.png', fullPage: true });

  await page.getByRole('button', { name: `Swap ${name} for another` }).click();
  await expect.poll(async () => (await names())[at]).not.toBe(name);
  const other = (await names())[at];
  expect((await names()).filter((_, i) => i !== at)).toEqual(before.filter((_, i) => i !== at));
  await page.getByRole('button', { name: 'Save this week' }).click();
  await expect(page.getByRole('button', { name: 'Edit week' })).toBeVisible();
  await expect(page.locator('.card', { hasText: other }).first()).toBeVisible();
  await expect(page.locator('.card', { hasText: name })).toHaveCount(0);
  expect(days()).toBe(planned.replaceAll(name, other)); // the same days and as often

  // Around and back to the same one, in one go: still one exercise, with its sessions.
  const ids = () => mine(`select string_agg(distinct w.exercise_id::text, ',' order by w.exercise_id::text) from public.week_items w where w.program_id = $P`);
  const was = ids();
  await page.getByRole('button', { name: 'Edit week' }).click();
  await expect(list.first()).toBeVisible();
  const place = (await names()).indexOf(other);
  for (let i = 0; i < 12; i++) {
    const now = (await names())[place];
    await page.getByRole('button', { name: `Swap ${now} for another` }).click();
    await expect.poll(async () => (await names())[place]).not.toBe(now);
    if ((await names())[place] === other) break;
  }
  expect((await names())[place]).toBe(other);
  await page.getByRole('button', { name: 'Save this week' }).click();
  await expect(page.getByRole('button', { name: 'Edit week' })).toBeVisible();
  await expect(page.locator('.card', { hasText: other }).first()).toBeVisible();
  expect(ids()).toBe(was);
  expect(days()).toBe(planned.replaceAll(name, other));

  // Once logged, it can't be swapped: that would take the log away.
  await page.locator('.card', { hasText: other }).first().locator('button.body').click();
  await page.locator('.card', { hasText: other }).first().getByRole('button', { name: 'RPE 8', exact: true }).click();
  await expect.poll(() => mine('select count(*) from public.logs l join public.week_items w on w.id = l.week_item_id where w.program_id = $P')).toBe('1');
  await page.getByRole('button', { name: 'Edit week' }).click();
  await expect(list.first()).toBeVisible();
  await expect(page.getByRole('button', { name: `Swap ${other} for another` })).toHaveCount(0);
  await expect(page.getByRole('button', { name: `Remove ${other}` })).toBeVisible();
});
