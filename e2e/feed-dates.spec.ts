import { expect, test } from '@playwright/test';
import { befriend, signUp, signUpWithBlock, sql } from './helpers.ts';

// Owner, 2026-12-21: "12/14/2026" reads differently by country. A week or more ago, the Feed says "14 Dec".
test('the Feed writes older days as "14 Dec", never in numbers', async ({ browser }) => {
  const t = `${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
  const friend = await (await browser.newContext()).newPage();
  const me = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  for (const p of [friend, me]) await p.clock.setFixedTime(new Date('2026-12-21T10:00'));
  const fe = `feeddate+${t}@example.com`, my = `feeddateme+${t}@example.com`;
  await signUpWithBlock(friend, fe, 'Goal');
  await signUp(me, my);
  befriend(my, fe);
  sql(`insert into public.logs (week_item_id, exercise_id, user_id, done, logged_at)
    select w.id, w.exercise_id, p.user_id, true, '2026-12-14T11:00Z' from public.week_items w join public.programs p on p.id = w.program_id
    join auth.users u on u.id = p.user_id join public.exercises e on e.id = w.exercise_id
    where u.email = '${fe}' and e.name = 'Running' and w.session_no = 1`);
  await me.goto('/#/friends');
  await expect(me.getByText('14 Dec', { exact: true })).toBeVisible();
  await expect(me.getByText(/\d+\/\d+\/\d{4}/)).toHaveCount(0);
  await me.screenshot({ path: 'test-results/feed-dates.png' });
});
