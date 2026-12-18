import { expect, test } from '@playwright/test';
import { befriend, signUpWithBlock, sql } from './helpers.ts';

test('friends see each other’s training and comment; only friends, even when private', async ({ browser }) => {
  const t = Date.now();
  const alice = await (await browser.newContext()).newPage();
  const bob = await (await browser.newContext()).newPage();
  await signUpWithBlock(alice, `alice+${t}@example.com`, 'Send my 7C project');
  await signUpWithBlock(bob, `bob+${t}@example.com`, 'Secret goal');
  befriend(`bob+${t}@example.com`, `alice+${t}@example.com`);

  // Alice names herself, stays private, logs a hang and an achievement.
  await alice.getByRole('button', { name: 'Profile' }).click();
  await alice.getByLabel('My name').fill(`Alice ${t}`);
  await alice.getByRole('button', { name: 'My week' }).click(); // leaving the page saves it
  await expect.poll(() => sql(`select count(*) from public.profiles where display_name = 'Alice ${t}'`)).toBe('1');
  await alice.locator('.card', { hasText: 'Max hangs' }).first().locator('button.body').click();
  await alice.locator('.card', { hasText: 'Max hangs' }).first().getByRole('button', { name: 'RPE 7', exact: true }).click();
  await expect(alice.getByText(/waiting to sync/)).toHaveCount(0);
  await alice.getByRole('button', { name: 'Add achievement' }).click();
  await alice.getByLabel('Name', { exact: true }).fill(`The Mandala ${t}`);
  await alice.getByLabel('Grade').fill('7C');
  await alice.getByRole('button', { name: 'Save' }).click();
  await expect(alice.getByText('Week 1 of 5')).toBeVisible();

  // Bob (private) sees Alice in Friends: one card for her day, with her picture. He opens her achievement and comments.
  await bob.getByRole('button', { name: 'Friends' }).click();
  const day = bob.locator('.card', { hasText: `The Mandala ${t}` });
  await expect(day.locator('.who svg')).toBeVisible();
  const row = (name: string) => day.getByRole('button', { name: new RegExp(name) });
  await row(`Sent The Mandala ${t}`).click();
  const send = day.locator('.detail');
  await expect(send.getByText('7C')).toBeVisible();
  await send.getByRole('button', { name: /Comment/ }).click();
  await send.getByLabel('Your comment').fill(`Huge! 🔥 ${t}`);
  await send.getByRole('button', { name: 'Send' }).click();
  await expect(send.getByText(`Huge! 🔥 ${t}`)).toBeVisible();
  // A tap elsewhere closes the field, and keeps what was typed.
  const field = send.getByLabel('Your comment');
  await field.fill('Half a thought');
  await field.click();
  await bob.waitForTimeout(300);
  await expect(field).toBeVisible();
  await bob.getByRole('heading', { name: 'Friends' }).click();
  await expect(field).toHaveCount(0);
  await send.getByRole('button', { name: 'Comment', exact: true }).click();
  await expect(field).toBeFocused();
  await expect(field).toHaveValue('Half a thought');
  // Opening another exercise closes this one; the closed row still says it has a comment.
  await row('Max hangs').click();
  await expect(field).toHaveCount(0);
  await expect(day.locator('.detail')).toHaveCount(1);
  await expect(row(`Sent The Mandala ${t}`)).toContainText('1');
  await row(`Sent The Mandala ${t}`).click();
  // And gives it a fist bump, takes it back, and gives it again.
  const fist = send.getByRole('button', { name: 'Fist bump', exact: true });
  const given = () => sql(`select count(*) from public.fist_bumps b join public.achievements a on a.id = b.achievement_id where a.name = 'The Mandala ${t}'`);
  await fist.click();
  await expect(fist).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(given).toBe('1');
  await fist.click();
  await expect(send.getByRole('button', { name: /see who/ })).toHaveCount(0);
  await expect.poll(given).toBe('0');
  await fist.click();
  await expect.poll(given).toBe('1');
  await bob.reload();
  await row(`Sent The Mandala ${t}`).click();
  await expect(fist).toHaveAttribute('aria-pressed', 'true');
  await send.getByRole('button', { name: '1 fist bump: see who' }).click();
  await expect(send.getByRole('dialog', { name: 'Fist bumps' }).locator('.person')).toHaveText(['You']);
  await send.getByRole('button', { name: 'Close' }).click();
  await expect(send.getByRole('dialog')).toHaveCount(0);
  await bob.screenshot({ path: 'test-results/b-feed.png' });

  // Bob opens Alice's profile from the friends list: goal and this week's logged hang.
  await bob.goto('/#/friends/list'); // the tab's name changes with its red number
  await bob.locator('.person button.who', { hasText: `Alice ${t}` }).click();
  bob.on('pageerror', (e) => { throw e; });
  await expect(bob.getByText('Goal: Send my 7C project')).toBeVisible();
  await expect(bob.locator('.card', { hasText: 'Max hangs' }).first().getByText('RPE 7')).toBeVisible();

  // He comments on an exercise she hasn't done yet.
  const pull = bob.locator('.card', { hasText: 'Weighted pull-ups' });
  await pull.getByRole('button', { name: 'Comment' }).click();
  await pull.getByLabel('Your comment').fill(`Go heavy ${t}`);
  await pull.getByRole('button', { name: 'Send' }).click();
  await expect(pull.getByText(`Go heavy ${t}`)).toBeVisible();

  // Her own training isn't in her feed.
  await alice.getByRole('button', { name: 'Friends' }).click();
  await expect(alice.getByRole('heading', { name: 'Friends' })).toBeVisible();
  await expect(alice.getByText('Loading…')).toHaveCount(0);
  await expect(alice.locator('.card', { hasText: `The Mandala ${t}` })).toHaveCount(0);
  // A red dot tells her about the comments, like for a friend request. It also appears when she comes back to the app.
  await alice.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(alice.getByTestId('news')).toBeVisible();
  await expect(alice.getByLabel('3 new stokes')).toBeVisible();
  await alice.screenshot({ path: 'test-results/n-badge.png' });
  await alice.getByRole('button', { name: /^Stokes/ }).click();
  const send2 = alice.locator('.card', { hasText: `The Mandala ${t}` });
  await expect(send2.getByText(`Huge! 🔥 ${t}`)).toBeVisible();
  await expect(send2.getByRole('button', { name: 'From Climber', exact: true })).toBeVisible(); // Bob has no name yet
  await expect(send2.getByRole('button', { name: 'Fist bump', exact: true })).toHaveCount(0); // not on her own
  await expect(alice.locator('.card.new')).toHaveCount(2);
  await expect(alice.getByTestId('news')).toHaveCount(0);
  await alice.screenshot({ path: 'test-results/n-new.png' });
  // Deleting a comment asks first.
  const heavy = alice.locator('.card', { hasText: `Go heavy ${t}` });
  const left = () => sql(`select count(*) from public.comments where body = 'Go heavy ${t}'`);
  await heavy.getByRole('button', { name: 'Delete comment' }).click();
  await expect(heavy.getByText('Delete this comment? It can’t be undone.')).toBeVisible();
  await alice.screenshot({ path: 'test-results/n-delete.png' });
  await heavy.getByRole('button', { name: 'Cancel' }).click();
  await expect(heavy.getByText('It can’t be undone.')).toHaveCount(0);
  expect(left()).toBe('1');
  // Opened once, they're no longer new, but they stay, and she can open the week they belong to.
  await alice.reload();
  await expect(send2).toBeVisible();
  await expect(alice.locator('.card.new')).toHaveCount(0);
  await expect(alice.getByTestId('news')).toHaveCount(0);
  await alice.screenshot({ path: 'test-results/n-seen.png' });
  await alice.getByRole('button', { name: 'Strength › Week 1' }).click();
  await expect(alice.getByRole('heading', { name: 'Strength' })).toBeVisible();
  await alice.goto('/#/');
  // She finds them on her week and on her achievement too, and answers.
  await alice.getByRole('button', { name: 'My week' }).click();
  const mine = alice.locator('.card', { hasText: 'Weighted pull-ups' });
  await expect(mine.getByLabel('1 comment')).toBeVisible();
  await mine.locator('button.body').click();
  await expect(mine.getByText(`Go heavy ${t}`)).toBeVisible();
  await mine.getByRole('button', { name: 'Comment', exact: true }).click();
  await mine.getByLabel('Your comment').fill(`I will ${t}`);
  await mine.getByRole('button', { name: 'Send' }).click();
  await expect(mine.getByLabel('2 comments')).toBeVisible();
  // Each comment has its writer's picture beside it.
  await expect(mine.locator('.comments .c .avatar')).toHaveCount(2);
  await alice.screenshot({ path: 'test-results/s-comments.png' });
  await bob.reload();
  await expect(bob.getByText(`I will ${t}`)).toBeVisible();
  const answer = mine.locator('.c', { hasText: `I will ${t}` });
  await answer.getByRole('button', { name: 'Delete comment' }).click();
  await answer.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(answer).toHaveCount(0);
  await expect(mine.getByLabel('1 comment')).toBeVisible();
  expect(sql(`select count(*) from public.comments where body = 'I will ${t}'`)).toBe('0');
  await alice.getByRole('button', { name: 'Profile' }).click();
  await expect(alice.getByText(`Huge! 🔥 ${t}`)).toBeVisible();

  // One card for her day, most recent first.
  await bob.goto('/#/friends');
  const hers = bob.locator('.card', { hasText: `Alice ${t}` });
  await expect(hers).toHaveCount(1);
  await expect(hers.locator('.ex')).toHaveText([new RegExp(`Sent The Mandala ${t}`), /Max hangs/]);
  await bob.screenshot({ path: 'test-results/s-feed.png' });
  // Deleted from her profile, it's gone for her friends too, with its comments.
  const bin = alice.getByRole('button', { name: `Delete The Mandala ${t}` });
  await bin.scrollIntoViewIfNeeded();
  await alice.screenshot({ path: 'test-results/s-bin.png' });
  await bin.click();
  await alice.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(alice.getByText('No sends logged yet.')).toBeVisible();
  await bob.reload();
  await expect(hers.locator('.ex')).toHaveText([/Max hangs/]);
  expect(sql(`select count(*) from public.comments where body = 'Huge! 🔥 ${t}'`)).toBe('0');

  // No longer friends: private means nothing is left to see.
  await bob.goto('/#/friends/list');
  await bob.locator('.person button.who', { hasText: `Alice ${t}` }).click();
  await bob.getByRole('button', { name: 'Remove friend' }).click();
  await bob.getByRole('button', { name: 'Yes, remove friend' }).click();
  await expect(bob.getByText('This profile is private.')).toBeVisible();
  await bob.goto('/#/friends');
  await expect(bob.getByText('Nothing in your feed yet.')).toBeVisible();
});
