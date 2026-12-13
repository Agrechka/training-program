import { expect, test } from '@playwright/test';
import { signUpWithBlock, sql } from './helpers.ts';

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

  // Alice gives an exercise of her block an icon, a colour, a focus, a description and an image.
  const card = alice.locator('.card', { hasText: 'Weighted pull-ups' });
  await card.locator('button.body').click();
  await shot(alice, 'week-open');
  await card.getByRole('button', { name: 'Edit Weighted pull-ups' }).click();
  await alice.getByRole('button', { name: 'Choose icon' }).click();
  await expect(alice.getByRole('group', { name: 'Icons' }).getByRole('button')).toHaveCount(40);
  await alice.getByRole('button', { name: 'One-arm pull-up', exact: true }).click();
  await alice.getByRole('button', { name: 'red', exact: true }).click();
  await shot(alice, 'form');
  await alice.getByRole('button', { name: 'Pull', exact: true }).click();
  await alice.getByLabel('Description').fill(`Pause at the top ${t}`);
  await alice.getByLabel('Image').setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: await alice.screenshot() });
  await expect(alice.getByAltText('How to do Weighted pull-ups')).toBeVisible();
  await alice.getByRole('button', { name: 'Save', exact: true }).click();
  await card.locator('button.body').click();
  await expect(card.getByText(`Pause at the top ${t}`)).toBeVisible();
  await expect(card.getByAltText('How to do Weighted pull-ups')).toBeVisible();
  expect(sql(`select icon, color, focus from public.exercise_library where description = 'Pause at the top ${t}'`)).toBe('one-arm-pull-up|red|{pull}');

  // And creates one that isn't in a block; icon and focus are optional.
  await alice.getByRole('button', { name: 'Exercises' }).click();
  await alice.getByRole('button', { name: '+ New exercise' }).click();
  await alice.getByLabel('Name').fill(`Dragon flag ${t}`);
  await alice.getByLabel('Description').fill('Slow on the way down');
  await alice.getByLabel('Image').setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: await alice.screenshot() });
  await alice.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(alice.locator('.card', { hasText: `Dragon flag ${t}` })).toBeVisible();

  // Bob adds a recommended exercise.
  await bob.getByRole('button', { name: 'Exercises' }).click();
  await bob.getByRole('button', { name: 'Search exercises' }).click();
  const preset = bob.locator('.card', { hasText: 'Open-hand max dead hangs' });
  await preset.locator('button.body').click();
  await expect(preset.getByText(/RPE 8 · 3 sets of 3 hangs/)).toBeVisible();
  await shot(bob, 'search');
  await preset.getByRole('button', { name: 'Add Open-hand max dead hangs to my exercises' }).click();
  await expect(preset.getByLabel('In my exercises')).toBeVisible();

  // He finds Alice's, copies it, and keeps it after she goes private.
  await bob.getByLabel('Search exercises').fill(`pause ${t}`);
  await expect(bob.locator('.card')).toHaveCount(1);
  await expect(bob.locator('.card', { hasText: 'Weighted pull-ups' }).getByLabel('In my exercises')).toBeVisible();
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
  sql(`update public.programs set status = 'completed', completed_at = now() where user_id = (select id from auth.users where email = 'bob-lib+${t}@example.com')`);
  await bob.goto('/#/editor');
  await bob.reload();
  await bob.getByRole('button', { name: 'Copy my last block' }).click();
  const choose = async (name: string) => {
    await bob.getByRole('button', { name: '+ Add exercise' }).click();
    await bob.getByLabel('Search exercises').fill(name);
    await bob.locator('.hit', { hasText: name }).click();
    await expect(bob.locator('[data-ex]').last()).toContainText(name);
  };
  await choose(`Dragon flag ${t}`);
  await choose('Assisted 1-arm pull-ups');
  await expect(bob.locator('.card').last()).toContainText('Assisted 1-arm pull-ups');
  await choose('Open-hand max dead hangs');
  await expect(bob.locator('.card').last()).toContainText('Open-hand max dead hangs');
  sql(`update public.profiles set visibility = 'public' where display_name = 'Libby ${t}';
       insert into public.exercise_library (user_id, name, movement_key, type, description) select id, 'Towel hang ${t}', 'towel-hang-${t}', 'REPS', 'On a towel' from public.profiles where display_name = 'Libby ${t}'`);
  await choose(`Towel hang ${t}`);
  await expect(bob.locator('[data-ex]').last()).toContainText('On a towel');
  await shot(bob, 'editor');
  await bob.getByLabel('Goal of the cycle').fill('Core');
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
