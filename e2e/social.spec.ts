import { expect, test } from '@playwright/test';
import { signUpWithBlock } from './helpers.ts';

test('public friends see each other, comment; going private hides everything', async ({ browser }) => {
  const t = Date.now();
  const alice = await (await browser.newContext()).newPage();
  const bob = await (await browser.newContext()).newPage();
  await signUpWithBlock(alice, `alice+${t}@example.com`, 'Send my 7C project');
  await signUpWithBlock(bob, `bob+${t}@example.com`, 'Secret goal');

  // Alice names herself, goes public, logs a hang and an achievement.
  await alice.getByRole('button', { name: 'Profile' }).click();
  await alice.getByLabel('Name shown to friends').fill(`Alice ${t}`);
  await alice.getByLabel('Public profile').check();
  await alice.getByRole('button', { name: 'Save' }).click();
  await expect(alice.getByText('Saved')).toBeVisible();
  await alice.getByRole('button', { name: 'My week' }).click();
  await alice.locator('.card', { hasText: 'Max hangs' }).first().locator('button.body').click();
  await alice.locator('.card', { hasText: 'Max hangs' }).first().getByRole('button', { name: 'RPE 7', exact: true }).click();
  await expect(alice.getByText(/waiting to sync/)).toHaveCount(0);
  await alice.getByRole('button', { name: 'Add achievement' }).click();
  await alice.getByLabel('Name').fill(`The Mandala ${t}`);
  await alice.getByLabel('Grade').fill('7C');
  await alice.getByRole('button', { name: 'Save' }).click();
  await expect(alice.getByText('Week 1 of 5')).toBeVisible();

  // Bob (private) sees Alice in Friends and comments on her achievement.
  await bob.getByRole('button', { name: 'Friends' }).click();
  const send = bob.locator('.card', { hasText: `The Mandala ${t}` });
  await send.getByRole('button', { name: /Comment/ }).click();
  await send.getByLabel('Comment').fill(`Huge! 🔥 ${t}`);
  await send.getByRole('button', { name: 'Send' }).click();
  await expect(send.getByText(`Huge! 🔥 ${t}`)).toBeVisible();

  // Bob opens Alice's profile from the friends list: goal and this week's logged hang.
  await bob.getByRole('button', { name: 'Friends', exact: true }).last().click();
  await bob.locator('.friend', { hasText: `Alice ${t}` }).click();
  bob.on('pageerror', (e) => { throw e; });
  await expect(bob.getByText('Goal: Send my 7C project')).toBeVisible();
  await expect(bob.locator('.card', { hasText: 'Max hangs' }).first().getByText('RPE 7')).toBeVisible();

  // He comments on an exercise she hasn't done yet.
  const pull = bob.locator('.card', { hasText: 'Weighted pull-ups' });
  await pull.getByRole('button', { name: 'Comment' }).click();
  await pull.getByLabel('Comment').fill(`Go heavy ${t}`);
  await pull.getByRole('button', { name: 'Send' }).click();
  await expect(pull.getByText(`Go heavy ${t}`)).toBeVisible();

  // Her own training isn't in her feed, and private Bob isn't listed.
  await alice.getByRole('button', { name: 'Friends' }).click();
  await expect(alice.getByRole('heading', { name: 'Friends' })).toBeVisible();
  await expect(alice.getByText('Loading…')).toHaveCount(0);
  await expect(alice.locator('.card', { hasText: `The Mandala ${t}` })).toHaveCount(0);
  await expect(alice.getByText('Secret goal')).toHaveCount(0);
  await alice.goto('/#/friends/list');
  await expect(alice.getByText('Loading…')).toHaveCount(0);
  await expect(alice.locator('.friend', { hasText: /^Climber$/ })).toHaveCount(0);
  // She finds the comments on her week and on her achievement, and answers.
  await alice.getByRole('button', { name: 'My week' }).click();
  const mine = alice.locator('.card', { hasText: 'Weighted pull-ups' });
  await expect(mine.getByLabel('1 comment')).toBeVisible();
  await mine.locator('button.body').click();
  await expect(mine.getByText(`Go heavy ${t}`)).toBeVisible();
  await mine.getByRole('button', { name: 'Comment', exact: true }).click();
  await mine.getByLabel('Comment', { exact: true }).fill(`I will ${t}`);
  await mine.getByRole('button', { name: 'Send' }).click();
  await expect(mine.getByLabel('2 comments')).toBeVisible();
  await alice.screenshot({ path: 'test-results/s-comments.png' });
  await bob.reload();
  await expect(bob.getByText(`I will ${t}`)).toBeVisible();
  await alice.getByRole('button', { name: 'Profile' }).click();
  await expect(alice.getByText(`Huge! 🔥 ${t}`)).toBeVisible();

  // Most recent first.
  await bob.goto('/#/friends');
  const hers = bob.locator('.card', { hasText: `Alice ${t}` });
  await expect(hers).toHaveCount(2);
  await expect(hers.first()).toContainText('The Mandala');
  await bob.screenshot({ path: 'test-results/s-feed.png' });

  // Alice goes private: Bob's feed and her profile page go empty.
  await alice.getByRole('button', { name: 'Profile' }).click();
  await alice.getByLabel('Public profile').uncheck();
  await alice.getByRole('button', { name: 'Save' }).click();
  await expect(alice.getByText('Saved')).toBeVisible();
  await bob.goto('/#/friends');
  await bob.reload();
  await expect(bob.getByRole('heading', { name: 'Friends' })).toBeVisible();
  await expect(bob.getByText(`The Mandala ${t}`)).toHaveCount(0);
});
