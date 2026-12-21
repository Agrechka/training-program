import { expect, test } from '@playwright/test';
import { befriend, signUpWithBlock, sql } from './helpers.ts';

// A week whose 7 days are over but isn't finished says so, on my home page and on a friend's (owner, 2026-12-21):
// "Week 1 is over." in the card with its progress, "Finish week 1" under it, "Past week · 11–17 Dec" above the days,
// and dates beside the weekdays everywhere, so an old week can't pass for this one.
test('an overdue week: over on my home page, ended on a friend’s, dates beside the days', async ({ browser }) => {
  const t = `${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
  const mine = `overdue+${t}@example.com`, theirs = `overfriend+${t}@example.com`;
  const me = await (await browser.newContext()).newPage();
  const friend = await (await browser.newContext()).newPage();
  const errors: string[] = [];
  me.on('pageerror', (e) => errors.push(e.message));
  friend.on('pageerror', (e) => errors.push(e.message));
  for (const p of [me, friend]) await p.clock.setFixedTime(new Date('2026-12-21T10:00')); // a Monday
  await signUpWithBlock(me, mine, 'Goal');
  await signUpWithBlock(friend, theirs, 'Their goal');
  befriend(mine, theirs);
  const P = `(select p.id from public.programs p join auth.users u on u.id = p.user_id where u.email = '${mine}' and p.status = 'active')`;
  // Week 1 ran Friday 11 to Thursday 17 December; today is its day 11. Everything planned on its Friday.
  sql(`update public.programs set start_date = '2026-12-11', week_one = '2026-12-11' where id = ${P}`);
  sql(`update public.week_items set day = 5, day_order = null where program_id = ${P}`);
  const total = Number(sql(`select count(*) from public.week_items where program_id = ${P}`));
  await me.reload();

  const card = me.locator('section').first();
  await expect(card.getByText('Week 1 is over.')).toBeVisible();
  await expect(card.locator('.status')).toHaveText('Finish by Thursday 24');
  await expect(card.getByText(`${total} not logged`)).toBeVisible();
  await expect(me.getByRole('button', { name: 'Auto-plan week' })).toHaveCount(0); // a week that is over is finished, not planned (owner, 2026-12-21)
  await expect(me.getByRole('button', { name: 'Add achievement' })).toHaveCount(0);
  await expect(me.getByText('Past week · 11–17 Dec')).toBeVisible();
  await expect(me.getByRole('group', { name: 'Friday', exact: true }).locator('h2')).toContainText('Friday11 Dec');
  await expect(me.getByRole('group', { name: 'Monday', exact: true }).locator('h2')).toContainText('Monday14 Dec');
  await expect(me.locator('.day .tag', { hasText: 'Today' })).toHaveCount(0); // today isn't in this week
  await me.screenshot({ path: 'test-results/overdue-mine.png' });
  // On the narrowest phone the deadline, date included, stays inside the card.
  await me.setViewportSize({ width: 320, height: 760 });
  const inside = () => me.locator('section').first().evaluate((c) => {
    const s = c.querySelector('.status')!.getBoundingClientRect(), box = c.getBoundingClientRect();
    return s.right <= box.right - parseFloat(getComputedStyle(c).paddingRight) + 1;
  });
  expect(await inside()).toBe(true);
  await me.locator('section').first().screenshot({ path: 'test-results/overdue-mine-320.png' });
  await me.setViewportSize({ width: 390, height: 844 });

  // A forgotten exercise logged now fills the week up.
  await me.getByRole('button', { name: /^Mark .* done$/ }).first().click();
  await expect(card.getByText(`${total - 1} not logged`)).toBeVisible();

  // A friend sees that the week ended, not that it's this week.
  const myId = sql(`select id from auth.users where email = '${mine}'`);
  await friend.goto(`/#/person/${myId}`);
  const band = friend.getByRole('note');
  await expect(band).toContainText('Week 1 ended 4 days ago');
  await expect(band).toContainText('11–17 Dec');
  await expect(friend.getByRole('group', { name: 'Friday', exact: true }).locator('h3')).toContainText('Friday11 Dec');
  await expect(friend.locator('.day .tag', { hasText: 'Today' })).toHaveCount(0);
  await friend.screenshot({ path: 'test-results/overdue-friend.png', fullPage: true });

  // Finishing with exercises not logged asks first, then counts them as skipped and opens the review.
  await me.getByRole('button', { name: 'Finish week 1' }).click();
  const ask = me.getByText(`${total - 1} exercises aren’t logged. Finish week 1 and count them as skipped?`);
  await expect(ask).toBeVisible();
  await me.screenshot({ path: 'test-results/overdue-ask.png' });
  await me.getByRole('button', { name: 'Not yet' }).click();
  await expect(ask).toHaveCount(0);
  await me.getByRole('button', { name: 'Finish week 1' }).click();
  await me.getByRole('button', { name: 'Yes, finish' }).click();
  await expect(me.getByRole('button', { name: 'Start week 2' })).toBeVisible();
  expect(sql(`select count(*) filter (where l.done) || ':' || count(*) filter (where not l.done) from public.logs l join public.week_items w on w.id = l.week_item_id where w.program_id = ${P}`))
    .toBe(`1:${total - 1}`);

  // A running week: dates beside the days, and Today where it belongs. No band on the friend's page.
  await me.getByRole('button', { name: 'Start week 2' }).click();
  await expect(card.getByText('Week 2 of 5')).toBeVisible();
  await expect(card.getByText('Week 1 is over.')).toHaveCount(0);
  await expect(me.getByText(/^Past week/)).toHaveCount(0);
  await expect(me.getByRole('group', { name: 'Friday', exact: true }).locator('h2')).toContainText('Friday18 Dec');
  // The day a card is dragged over keeps its size and place: only its colour changes.
  const look = () => me.getByRole('group', { name: 'Friday', exact: true }).evaluate((g) => { const c = getComputedStyle(g); return `${c.marginTop} ${c.fontSize}`; });
  const before = await look();
  await me.getByRole('group', { name: 'Friday', exact: true }).evaluate((g) => g.classList.add('over'));
  expect(await look()).toBe(before);
  await friend.reload();
  await expect(friend.getByText('week 2 of 5')).toBeVisible();
  await expect(friend.getByRole('note')).toHaveCount(0);
  expect(errors).toEqual([]);
});
