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

  // Alice describes an exercise of her block from its card, with an image.
  const card = alice.locator('.card', { hasText: 'Weighted pull-ups' });
  await card.getByRole('button', { name: /Weighted pull-ups/ }).click();
  await card.getByRole('button', { name: '+ Description or image' }).click();
  await alice.getByLabel('Description').fill(`Pause at the top ${t}`);
  await alice.getByLabel('Image').setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: await alice.screenshot() });
  await expect(alice.getByAltText('How to do Weighted pull-ups')).toBeVisible();
  await alice.getByRole('button', { name: 'Save', exact: true }).click();
  await card.getByRole('button', { name: /Weighted pull-ups/ }).click();
  await expect(card.getByText(`Pause at the top ${t}`)).toBeVisible();
  await expect(card.getByAltText('How to do Weighted pull-ups')).toBeVisible();

  // And creates one that isn't in a block.
  await alice.getByRole('button', { name: 'Exercises' }).click();
  await expect(alice.getByRole('button', { name: '+ New exercise' })).toBeVisible();
  await expect(alice.locator('.card', { hasText: 'Max hangs' })).toBeVisible();
  await alice.getByRole('button', { name: '+ New exercise' }).click();
  await alice.getByLabel('Name').fill(`Dragon flag ${t}`);
  await alice.getByLabel('Description').fill('Slow on the way down');
  await alice.getByLabel('Image').setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: await alice.screenshot() });
  await alice.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(alice.locator('.card', { hasText: `Dragon flag ${t}` })).toBeVisible();

  // Bob finds it, copies it, and keeps it after Alice goes private.
  await bob.getByRole('button', { name: 'Exercises' }).click();
  await bob.getByRole('button', { name: 'Search exercises' }).click();
  await bob.getByLabel('Search exercises').fill(`pause ${t}`);
  await expect(bob.locator('.card', { hasText: `Pause at the top ${t}` }).getByText('✓ In my exercises')).toBeVisible();
  await bob.getByLabel('Search exercises').fill(`dragonflag ${t}`);
  await expect(bob.locator('.card')).toHaveCount(1);
  const hit = bob.locator('.card', { hasText: `Dragon flag ${t}` });
  await expect(hit.getByAltText(`How to do Dragon flag ${t}`)).toBeVisible();
  await bob.screenshot({ path: 'test-results/search.png' });
  await hit.getByRole('button', { name: '+ Add to my exercises' }).click();
  await expect(hit.getByText('✓ In my exercises')).toBeVisible();
  await expect(hit.getByText('2 climbers do this')).toBeVisible();
  sql(`update public.profiles set visibility = 'private' where display_name = 'Libby ${t}'`);
  await bob.getByRole('button', { name: 'My exercises' }).click();
  const mine = bob.locator('.card', { hasText: `Dragon flag ${t}` });
  await expect(mine.getByText('Slow on the way down')).toBeVisible();
  await expect(mine.getByAltText(`How to do Dragon flag ${t}`)).toBeVisible();
  await bob.screenshot({ path: 'test-results/mine.png' });

  // Bob's next block can use it.
  sql(`update public.programs set status = 'completed', completed_at = now() where user_id = (select id from auth.users where email = 'bob-lib+${t}@example.com')`);
  await bob.goto('/#/editor');
  await bob.reload();
  await bob.getByLabel('Add from my exercises').selectOption({ label: `Dragon flag ${t} (Reps)` });
  await bob.getByLabel('Goal of the block (required)').fill('Core');
  await bob.getByRole('button', { name: 'Start block' }).click();
  const used = bob.locator('.card', { hasText: `Dragon flag ${t}` });
  await used.getByRole('button', { name: /Dragon flag/ }).click();
  await expect(used.getByText('Slow on the way down')).toBeVisible();
  await bob.locator('.card', { hasText: `Dragon flag ${t}` }).screenshot({ path: 'test-results/card.png' });

  // Deleting removes the entry but not the block exercise.
  await used.getByRole('button', { name: 'Edit description or image' }).click();
  await bob.getByRole('button', { name: 'Delete', exact: true }).click();
  await bob.getByRole('button', { name: 'Delete exercise' }).click();
  await expect(used).toBeVisible();
  await bob.getByRole('button', { name: 'Exercises' }).click();
  await expect(bob.getByRole('button', { name: '+ New exercise' })).toBeVisible();
  await expect(bob.locator('.card', { hasText: 'Max hangs' })).toBeVisible();
  await expect(used).toHaveCount(0);
  expect(errors).toEqual([]);
});
