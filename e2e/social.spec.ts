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
  await expect(bob.getByRole('button', { name: `Alice ${t}` }).first()).toBeVisible();
  const send = bob.locator('.card', { hasText: `The Mandala ${t}` });
  await send.getByRole('button', { name: /Comment/ }).click();
  await send.getByLabel('Comment').fill(`Huge! 🔥 ${t}`);
  await send.getByRole('button', { name: 'Send' }).click();
  await expect(send.getByText(`Huge! 🔥 ${t}`)).toBeVisible();

  // Bob opens Alice's profile: goal and this week's logged hang.
  await bob.getByRole('button', { name: `Alice ${t}` }).first().click();
  bob.on('pageerror', (e) => { throw e; });
  await expect(bob.getByText('Goal of the cycle: Send my 7C project')).toBeVisible();
  await expect(bob.locator('.card', { hasText: 'Max hangs' }).first().getByText('RPE 7')).toBeVisible();

  // Alice sees Bob's comment; Bob is private so Alice doesn't see his block.
  await alice.getByRole('button', { name: 'Friends' }).click();
  await expect(alice.getByText(`Huge! 🔥 ${t}`)).toBeVisible();
  await expect(alice.getByText('Secret goal')).toHaveCount(0);
  await expect(alice.getByText(`Huge! 🔥 ${t}`)).toBeVisible(); // Bob's comment, signed "Climber"
  await expect(alice.locator('main > .row button')).not.toContainText(['Climber']); // private Bob isn't listed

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
