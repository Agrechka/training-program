import { expect, test } from '@playwright/test';
import { endBlock, signUp, signUpWithBlock, sql } from './helpers.ts';

test('describe an exercise with an image, find and copy a friend’s, use it in a block', async ({ browser }) => {
  const t = Date.now();
  const alice = await (await browser.newContext()).newPage();
  const bob = await (await browser.newContext()).newPage();
  const errors: string[] = [];
  for (const p of [alice, bob]) p.on('pageerror', (e) => errors.push(e.message));
  await signUpWithBlock(alice, `alice-lib+${t}@example.com`, 'Goal');
  await signUpWithBlock(bob, `bob-lib+${t}@example.com`, 'Goal');
  sql(`update public.profiles set visibility = 'public', display_name = 'Libby ${t}' where id = (select id from auth.users where email = 'alice-lib+${t}@example.com')`);

  const shot = (p: typeof alice, name: string) => p.screenshot({ path: `test-results/${name}.png` });
  await shot(alice, 'week');

  // Alice gives an exercise of her block an icon (climbing sessions have no body part), a description and an image.
  const card = alice.locator('.card', { hasText: 'Rope climbing' });
  await card.locator('button.body').click();
  await shot(alice, 'week-open');
  await card.getByRole('button', { name: 'Edit Rope climbing' }).click();
  await alice.getByRole('button', { name: 'Choose icon' }).click();
  await expect(alice.getByRole('group', { name: 'Icons' }).getByRole('button')).toHaveCount(40);
  await alice.getByRole('button', { name: 'One-arm pull-up', exact: true }).click();
  await shot(alice, 'form');
  await expect(alice.getByRole('button', { name: 'Climbing', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await alice.getByLabel('Description').fill(`Pause at the top ${t}`);
  await alice.getByLabel('Image').setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: await alice.screenshot() });
  await expect(alice.getByAltText('How to do Rope climbing')).toBeVisible();
  await alice.getByRole('button', { name: 'Save', exact: true }).click();
  await card.locator('button.body').click();
  await expect(card.getByText(`Pause at the top ${t}`)).toBeVisible();
  await expect(card.getByAltText('How to do Rope climbing')).toBeVisible();
  expect(sql(`select icon from public.exercise_library where description = 'Pause at the top ${t}'`)).toBe('one-arm-pull-up');

  // And creates one that isn't in a block; icon and focus are optional.
  await alice.getByRole('button', { name: 'Exercises' }).click();
  await alice.getByRole('button', { name: '+ New exercise' }).click();
  await alice.getByLabel('Name', { exact: true }).fill(`Dragon flag ${t}`);
  for (const name of ['Sets', 'Reps', 'Weight']) await alice.getByRole('button', { name, exact: true }).click();
  await alice.getByLabel('Description').fill('Slow on the way down');
  await alice.getByLabel('Image').setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: await alice.screenshot() });
  await alice.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(alice.locator('.card', { hasText: `Dragon flag ${t}` })).toBeVisible();

  // Bob adds a recommended exercise.
  await bob.getByRole('button', { name: 'Exercises' }).click();
  await bob.getByRole('button', { name: 'GetStrong' }).click();
  const preset = bob.locator('.card', { hasText: 'Open-hand max dead hangs' });
  await preset.locator('button.body').click();
  await expect(preset.getByText(/3 sets of 3 hangs/)).toBeVisible();
  await shot(bob, 'search');
  await preset.getByRole('button', { name: 'Add Open-hand max dead hangs to my exercises' }).click();
  await expect(preset.getByLabel('In my exercises')).toBeVisible();

  // He finds Alice's, copies it, and keeps it after she goes private.
  await bob.getByLabel('Search exercises').fill(`pause ${t}`);
  await expect(bob.getByText('Nothing found. Try Community.')).toBeVisible();
  await bob.getByRole('button', { name: 'Community' }).click(); // keeps the search
  await expect(bob.locator('.card')).toHaveCount(1);
  await expect(bob.locator('.card', { hasText: 'Rope climbing' }).getByLabel('In my exercises')).toBeVisible();
  await bob.getByLabel('Search exercises').fill(`libby ${t}`); // by climber: what she made, not what her block came with
  await expect(bob.locator('.card', { hasText: `Dragon flag ${t}` })).toBeVisible();
  await expect(bob.locator('.card', { hasText: 'Weighted pull-ups' })).toHaveCount(0);
  await shot(bob, 'community');
  await bob.getByLabel('Search exercises').fill(`dragonflag ${t}`);
  await expect(bob.locator('.card')).toHaveCount(1);
  const hit = bob.locator('.card', { hasText: `Dragon flag ${t}` });
  await hit.getByRole('button', { name: `Add Dragon flag ${t} to my exercises` }).click();
  await expect(hit.getByLabel('In my exercises')).toBeVisible();
  await hit.locator('button.body').click();
  await expect(hit.getByText('2 climbers do this')).toBeVisible();
  await expect(hit.getByAltText(`How to do Dragon flag ${t}`)).toBeVisible();
  sql(`update public.profiles set visibility = 'private' where display_name = 'Libby ${t}'`);
  await bob.getByRole('button', { name: 'My exercises' }).click();
  await expect(bob.locator('.card', { hasText: 'Open-hand max dead hangs' })).toBeVisible();
  await shot(bob, 'mine');
  await bob.locator('.card', { hasText: `Dragon flag ${t}` }).locator('button').click();
  await expect(bob.getByLabel('Description')).toHaveValue('Slow on the way down');
  await expect(bob.getByAltText(`How to do Dragon flag ${t}`)).toBeVisible();

  // Bob's next block uses it, and a recommended exercise he didn't have yet.
  await bob.getByRole('button', { name: '‹ Back' }).click();
  await bob.getByRole('button', { name: 'My week' }).click();
  await endBlock(bob);
  await bob.getByRole('button', { name: 'Create a power block' }).click();
  await bob.getByRole('button', { name: 'Copy my last block' }).click();
  const choose = async (name: string) => {
    await bob.getByRole('button', { name: '+ Add exercise' }).click();
    await bob.getByLabel('Search exercises').fill(name);
    await bob.locator('.hit', { hasText: name }).click();
    await expect(bob.locator('[data-ex]', { hasText: name })).toBeInViewport(); // in its place in the order, opened and scrolled to
  };
  await choose(`Dragon flag ${t}`);
  await choose('Assisted 1-arm pull-ups');
  await choose('Open-hand max dead hangs');
  sql(`update public.profiles set visibility = 'public' where display_name = 'Libby ${t}';
       insert into public.exercise_library (user_id, name, movement_key, type, description) select id, 'Towel hang ${t}', 'towel-hang-${t}', 'REPS', 'On a towel' from public.profiles where display_name = 'Libby ${t}'`);
  await choose(`Towel hang ${t}`);
  await expect(bob.locator('[data-ex]', { hasText: `Towel hang ${t}` })).toContainText('On a towel');
  await shot(bob, 'editor');
  await bob.getByRole('button', { name: 'Start block' }).click();
  await expect(bob.getByText('Week 1 of')).toBeVisible();
  await expect(bob.locator('.card', { hasText: 'Open-hand max dead hangs' }).getByText('3×3×7s @20mm')).toBeVisible();
  // Progress there is a thinner band, not kilos: the trainer stays off.
  expect(sql(`select e.coach_enabled from public.exercises e join public.programs p on p.id = e.program_id join auth.users u on u.id = p.user_id
              where u.email = 'bob-lib+${t}@example.com' and e.movement_key = 'assisted-one-arm-pull-up'`)).toBe('f');
  const used = bob.locator('.card', { hasText: `Dragon flag ${t}` });
  await used.locator('button.body').click();
  await expect(used.getByText('Slow on the way down')).toBeVisible();

  // Deleting removes the entry but not the block exercise.
  await used.getByRole('button', { name: `Edit Dragon flag ${t}` }).click();
  await bob.getByRole('button', { name: 'Delete', exact: true }).click();
  await bob.getByRole('button', { name: 'Delete exercise' }).click();
  await expect(used).toBeVisible();
  await bob.getByRole('button', { name: 'Exercises' }).click();
  await expect(bob.getByRole('button', { name: '+ New exercise' })).toBeVisible();
  await expect(used).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('my exercises start empty, and recommended ones are kept or turned into my own', async ({ page }) => {
  const t = Date.now();
  await signUp(page, `own+${t}@example.com`);
  await page.getByRole('button', { name: 'Exercises' }).click();
  await expect(page.getByRole('heading', { name: 'Nothing here yet' })).toBeVisible();
  await page.screenshot({ path: 'test-results/x-empty.png' });

  // An exercise my blocks use isn't mine because of that.
  sql(`insert into public.exercise_library (user_id, name, movement_key, type, description)
    select id, 'Weighted pull-ups', 'weighted-pullup', 'REPS', 'typo' from auth.users where email = 'own+${t}@example.com'`);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Nothing here yet' })).toBeVisible();

  await page.getByRole('button', { name: 'Find exercises to add' }).click();
  const pulls = page.locator('.card', { has: page.getByText('Weighted pull-ups', { exact: true }) });
  await pulls.getByRole('button', { name: 'Add Weighted pull-ups to my exercises' }).click();
  await expect(pulls.getByLabel('In my exercises')).toBeVisible();
  await page.getByRole('button', { name: 'My exercises', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Saved from GetStrong' })).toBeVisible();
  await pulls.locator('button.body').click();
  await expect(pulls.getByText(/4 sets of 3 reps/)).toBeVisible();
  await expect(page.getByText('typo')).toHaveCount(0);

  // My own version needs its own name.
  await pulls.getByRole('button', { name: 'Make my own version' }).click();
  await expect(page.getByLabel('Name')).toHaveValue('My weighted pull-ups');
  await page.getByLabel('Name', { exact: true }).fill('weighted Pull-ups');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('is already a GetStrong exercise')).toBeVisible();
  await page.getByLabel('Name', { exact: true }).fill('Asymmetric pull-ups');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Made by me' })).toBeVisible();
  await page.screenshot({ path: 'test-results/x-mine.png' });

  await pulls.locator('button.body').click();
  await page.screenshot({ path: 'test-results/x-open.png' });
  await pulls.getByRole('button', { name: 'Remove from my exercises' }).click();
  await expect(pulls).toHaveCount(0);
  await expect(page.getByText('Asymmetric pull-ups')).toBeVisible();
});
