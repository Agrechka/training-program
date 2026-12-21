import { expect, test } from '@playwright/test';
import { signUp, signUpWithBlock, sql } from './helpers.ts';

test('find, ask, accept; public without being friends; block and unblock', async ({ browser }) => {
  const t = Date.now();
  const alice = await (await browser.newContext()).newPage();
  const bob = await (await browser.newContext()).newPage();
  const errors: string[] = [];
  for (const p of [alice, bob]) p.on('pageerror', (e) => errors.push(e.message));
  await signUpWithBlock(alice, `fa+${t}@example.com`, 'Goal of Ann');
  await signUpWithBlock(bob, `fb+${t}@example.com`, 'Goal of Ben');
  await alice.goto('/#/profile');
  await alice.getByLabel('My name').fill(`Ann ${t}`);
  await expect(alice.getByRole('button', { name: /^Private/ })).toHaveAttribute('aria-pressed', 'true');
  await alice.screenshot({ path: 'test-results/f-profile.png' });
  await alice.getByLabel('My name').press('Enter');
  await expect(alice.getByText('Saved')).toBeVisible();

  // Bob needs a name before he can ask.
  await bob.goto('/#/friends/list');
  await expect(bob.getByText('Friends can’t find you yet.')).toBeVisible();
  await bob.getByRole('button', { name: 'Find climbers' }).click();
  await expect(bob).toHaveURL(/#\/friends\/find$/);
  // Her whole email address finds her too, without showing it; part of it doesn't.
  await bob.getByLabel('Search climbers').fill(`FA+${t}@example.com`);
  await expect(bob.getByRole('button', { name: `Add Ann ${t} as a friend` })).toBeVisible();
  await expect(bob.getByText(`fa+${t}@example.com`)).toHaveCount(0);
  await bob.getByLabel('Search climbers').fill(`fa+${t}@example`);
  await expect(bob.getByRole('button', { name: `Add Ann ${t} as a friend` })).toHaveCount(0);
  await bob.getByLabel('Search climbers').fill(`ann ${t}`);
  await bob.getByRole('button', { name: `Add Ann ${t} as a friend` }).click();
  await expect(bob.getByText(/Add your name in your profile first/)).toBeVisible();
  await bob.goto('/#/profile');
  // Said while typing, without leaving the box. One letter more and it's free, then it saves by itself.
  const name = bob.getByLabel('My name');
  await name.pressSequentially(`ann.${t}`);
  await expect(bob.getByText('This name is taken.')).toBeVisible();
  await expect(name).toBeFocused();
  await bob.screenshot({ path: 'test-results/f-taken.png' });
  await name.press('x');
  await expect(bob.getByText('This name is taken.')).toHaveCount(0);
  await name.fill(`Ben ${t}`);
  await expect(bob.getByText('Saved')).toBeVisible();
  await expect(name).toBeFocused();

  // Private: he sees a name, nothing more, until she accepts.
  await bob.goto('/#/friends/find');
  await bob.getByLabel('Search climbers').fill(`ann ${t}`);
  await bob.getByRole('button', { name: new RegExp(`^Ann ${t}`) }).first().click();
  await expect(bob.getByText('This profile is private.')).toBeVisible();
  await expect(bob.getByText('Goal of Ann')).toHaveCount(0);
  await bob.getByRole('button', { name: /^Add Ann/ }).click();
  await expect(bob.getByText('Request sent')).toBeVisible();

  await alice.getByRole('button', { name: 'My week' }).click();
  await expect(alice.getByTestId('news')).toBeVisible();
  await alice.getByRole('button', { name: 'Friends' }).click();
  await expect(alice.getByLabel('1 friend request')).toBeVisible();
  await alice.locator('.tabs button').last().click();
  await alice.screenshot({ path: 'test-results/f-request.png' });
  await alice.getByRole('button', { name: `Accept Ben ${t}` }).click();
  await expect(alice.getByRole('heading', { name: 'Friend requests' })).toHaveCount(0);
  await expect(alice.getByTestId('news')).toHaveCount(0);

  await bob.reload();
  await expect(bob.getByText('Goal of Ann')).toBeVisible();
  const pull = bob.locator('.card', { hasText: 'Weighted pull-ups' });
  await pull.getByRole('button', { name: 'Comment' }).click();
  await pull.getByLabel('Your comment').fill(`Rude ${t}`);
  await pull.getByRole('button', { name: 'Send' }).click();
  await expect(pull.getByText(`Rude ${t}`)).toBeVisible();

  // She opens his profile from his comment, and blocks him.
  await alice.getByRole('button', { name: 'My week' }).click();
  const mine = alice.locator('.card', { hasText: 'Weighted pull-ups' });
  await mine.locator('button.body').click();
  await mine.getByRole('button', { name: `Ben ${t}` }).click();
  await alice.getByRole('button', { name: 'Block', exact: true }).click();
  await alice.screenshot({ path: 'test-results/f-block.png', fullPage: true });
  await alice.getByRole('button', { name: 'Yes, block' }).click();
  await expect(alice.getByText('You blocked this person.')).toBeVisible();
  await alice.goto('/#/');
  await expect(mine.getByText('3×3')).toBeVisible();
  await expect(mine.getByLabel('1 comment')).toHaveCount(0);
  // Public now, but not for him.
  await alice.goto('/#/profile');
  await alice.getByRole('button', { name: /^Public/ }).click();
  await expect(alice.getByRole('button', { name: /^Private/ })).toHaveAttribute('aria-pressed', 'true'); // asks first
  await alice.getByRole('button', { name: 'Make public' }).click();
  await expect(alice.getByText('Saved')).toBeVisible();
  await bob.reload();
  await expect(bob.getByText('This profile isn’t available.')).toBeVisible();
  await bob.goto('/#/friends/find');
  await bob.getByLabel('Search climbers').fill(`ann ${t}`);
  await expect(bob.getByText('Nobody found.')).toBeVisible();

  // Unblocked: not friends again, but her profile is public, so he sees it. It stays out of his activity.
  await alice.goto('/#/friends/list');
  await alice.getByRole('button', { name: `Unblock Ben ${t}` }).click();
  await expect(alice.getByRole('heading', { name: 'Blocked' })).toHaveCount(0);
  await bob.getByLabel('Search climbers').fill(`ann ${t} `);
  await bob.getByRole('button', { name: new RegExp(`^Ann ${t}`) }).first().click();
  await expect(bob.getByText('Goal of Ann')).toBeVisible();
  await bob.goto('/#/friends');
  await expect(bob.getByText('Nothing in your feed yet.')).toBeVisible();
  expect(errors).toEqual([]);
});

test('who made the app asks new people, who accept or decline', async ({ browser }) => {
  const t = Date.now();
  // Signed up through the app, so that it can log in later to read reported problems.
  const boss = await (await browser.newContext()).newPage();
  await signUp(boss, `founder+${t}@example.com`);
  const id = sql(`select id from auth.users where email = 'founder+${t}@example.com'`);
  sql(`update public.profiles set display_name = 'Founder ${t}' where id = '${id}'; delete from public.founder; insert into public.founder values ('${id}')`);
  const friends = () => sql(`select count(*) || '/' || count(*) filter (where accepted) from public.friendships join auth.users u on u.id = addressee_id where requester_id = '${id}' and u.email like '%+${t}@example.com'`); // not the sign-ups of other tests
  try {
    const yes = await (await browser.newContext()).newPage();
    await signUp(yes, `yes+${t}@example.com`);
    const card = yes.getByLabel('Welcome');
    await expect(card).toContainText('only friends you accept can see it');
    await expect(card).not.toContainText('Founder'); // the request waits in Friends, where nobody accepts it by mistake
    await expect(yes.getByTestId('news')).toBeVisible();
    await yes.screenshot({ path: 'test-results/f-welcome.png' });
    await card.getByRole('button', { name: 'OK' }).click();
    await expect(card).toHaveCount(0);
    expect(friends()).toBe('1/0');
    await yes.goto('/#/friends/list');
    await expect(yes.getByText(`Founder ${t} made this app. If you accept, you’ll see each other’s training.`)).toBeVisible();
    await yes.screenshot({ path: 'test-results/f-first-request.png' });
    await yes.getByRole('button', { name: `Accept Founder ${t}` }).click();
    await expect(yes.getByRole('heading', { name: 'Friend requests' })).toHaveCount(0);
    await expect(yes.getByTestId('news')).toHaveCount(0);
    expect(friends()).toBe('1/1');

    // Declined, it doesn't come back.
    const no = await (await browser.newContext()).newPage();
    await signUp(no, `no+${t}@example.com`);
    await no.getByLabel('Welcome').getByRole('button', { name: 'OK' }).click();
    await no.goto('/#/friends/list');
    await expect(no.getByRole('heading', { name: 'Friend requests' })).toBeVisible();
    await no.getByRole('button', { name: `Decline Founder ${t}` }).click();
    await expect(no.getByRole('heading', { name: 'Friend requests' })).toHaveCount(0);
    expect(friends()).toBe('1/1');
    await no.goto('/#/');
    await no.reload();
    await expect(no.getByRole('button', { name: 'Create a training program' })).toBeVisible();
    await expect(no.getByLabel('Welcome')).toHaveCount(0);

    // A reported problem reaches the founder, who answers it.
    await yes.goto('/#/report');
    await yes.getByLabel('What went wrong?').fill(`Broken ${t}`);
    await yes.getByRole('button', { name: 'Send' }).click();
    await expect(yes.getByText('Thanks, it’s sent.')).toBeVisible();
    await boss.goto('/#/profile');
    await boss.getByRole('link', { name: /Reported problems.*new/ }).click();
    const report = boss.locator('.card', { hasText: `Broken ${t}` });
    await expect(report.getByRole('button', { name: 'Climber' })).toBeVisible(); // no name yet
    await report.getByLabel('Status').selectOption('fixed');
    await report.getByLabel(/^Answer/).fill(`Fixed it, thanks! ${t}`);
    await report.getByRole('button', { name: 'Save' }).click();
    await expect(report.getByText('Saved')).toBeVisible();
    await boss.screenshot({ path: 'test-results/r-founder.png' });
    await yes.reload();
    const mine = yes.locator('.card', { hasText: `Broken ${t}` });
    await expect(mine.getByText('Fixed', { exact: true })).toBeVisible();
    await expect(mine).toContainText(`Asya: Fixed it, thanks! ${t}`);
    await yes.screenshot({ path: 'test-results/r-answer.png' });
  } finally {
    sql(`delete from public.founder where user_id = '${id}'`);
  }
});

test('find climbers: public ones A–Z, any name by its first letters, more as I scroll', async ({ browser }) => {
  const t = `${Date.now()}`;
  const me = await (await browser.newContext()).newPage();
  const errors: string[] = [];
  me.on('pageerror', (e) => errors.push(e.message));
  const person = (who: string, name: string, vis: string) => {
    const id = sql(`insert into auth.users (id, email) values (gen_random_uuid(), '${who}+${t}@example.com') returning id`);
    sql(`update public.profiles set display_name = '${name}', visibility = '${vis}' where id = '${id}'`);
  };
  // Earlier runs' people would fill the first page of "0 p" and push this run's off it: remove them.
  sql(`delete from auth.users where email ~ '^(pub|priv|word|browse|fill[0-9]+)\\+[0-9]+@example\\.com$'`);
  // "0…" sorts before the made-up people already in the local database.
  person('pub', `0 Pub ${t}`, 'public');
  person('priv', `0 Priv ${t}`, 'private');
  person('word', `Anna Q${t}`, 'public');
  // More than a page of public climbers, so scrolling loads more: an empty database (GitHub's) has none. "1…" sorts after "0 Pub".
  for (let k = 0; k < 21; k++) person(`fill${k}`, `1 Fill ${String(k).padStart(2, '0')} ${t}`, 'public');
  await signUp(me, `browse+${t}@example.com`);
  sql(`update public.profiles set display_name = 'Me ${t}' where id = (select id from auth.users where email = 'browse+${t}@example.com')`);
  await me.goto('/#/friends/list');
  await expect(me.getByLabel('Search climbers')).toHaveCount(0); // the search is on its own page now
  await me.getByRole('button', { name: 'Find climbers' }).click();
  await expect(me.getByLabel('Search climbers')).toBeFocused();
  const rows = me.locator('.person');

  // Empty: public ones A–Z, never private ones.
  await expect(me.getByText('Public climbers, A–Z. Type a name to find anyone.')).toBeVisible();
  await expect(rows.filter({ hasText: `0 Pub ${t}` })).toHaveCount(1); // "0…" comes among the first
  await expect(me.getByText(`0 Priv ${t}`)).toHaveCount(0);
  await expect(me.locator('.private')).toHaveCount(0);
  await me.screenshot({ path: 'test-results/find-empty.png' });
  // More load near the bottom, without a button.
  const first = await rows.count();
  expect(first).toBeGreaterThanOrEqual(20); // a page
  await rows.last().scrollIntoViewIfNeeded();
  await expect.poll(() => rows.count()).toBeGreaterThan(first);
  await expect(me.getByRole('button', { name: 'Show more' })).toHaveCount(0);

  // Letters: names that start with them, then names with a word that does; private ones with a lock.
  await me.getByLabel('Search climbers').fill(`0 p`);
  await expect(rows.filter({ hasText: `0 Priv ${t}` })).toContainText('Private');
  await expect(rows.filter({ hasText: `0 Pub ${t}` })).not.toContainText('Private');
  await me.getByLabel('Search climbers').fill(`q${t}`);
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText(`Anna Q${t}`);
  await me.getByLabel('Search climbers').fill(`0 Priv ${t}`);
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText(`0 Priv ${t}`);
  await me.screenshot({ path: 'test-results/find-private.png' });
  // A private one: their page shows only that it's private.
  await rows.first().locator('button.who').click();
  await expect(me.getByText('This profile is private.')).toBeVisible();
  await me.goBack();

  // Added from here: under "Requests sent" on Friends.
  await me.getByLabel('Search climbers').fill(`0 pub ${t}`);
  await me.getByRole('button', { name: `Add 0 Pub ${t} as a friend` }).click();
  await expect(rows.first()).toContainText('Request sent');
  await me.goto('/#/friends/list');
  await expect(me.getByRole('heading', { name: 'Requests sent' })).toBeVisible();
  await expect(me.getByText(`0 Pub ${t}`)).toBeVisible();
  expect(errors).toEqual([]);
});
