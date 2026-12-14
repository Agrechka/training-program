import { expect, test } from '@playwright/test';
import { befriend, signUpWithBlock, sql } from './helpers.ts';

test('years of comments come in pages, new ones first', async ({ page, browser }) => {
  const t = Date.now();
  const friend = await (await browser.newContext()).newPage();
  await signUpWithBlock(page, `many+${t}@example.com`, 'Goal');
  await signUpWithBlock(friend, `fan+${t}@example.com`, 'Goal');
  befriend(`fan+${t}@example.com`, `many+${t}@example.com`);
  const id = (who: string) => `(select id from auth.users where email = '${who}+${t}@example.com')`;
  sql(`insert into public.achievements (user_id, discipline, name, grade, style) select ${id('many')}, 'boulder', 'Boulder ' || n, '7A', 'flash' from generate_series(1, 25) n`);
  // The server sets a new comment's author and time itself, so the past is written afterwards.
  const comment = (body: string, age: string, only = '') =>
    sql(`select set_config('request.jwt.claims', json_build_object('sub', ${id('fan')})::text, false);
      with made as (insert into public.comments (achievement_id, body) select a.id, 'new' from public.achievements a where a.user_id = ${id('many')} ${only} returning 1) select count(*) from made;
      update public.comments c set body = '${body}', created_at = now() - ${age} from public.achievements a where a.id = c.achievement_id and a.user_id = ${id('many')} and c.body = 'new'`);
  comment('Old', `(26 - replace(a.name, 'Boulder ', '')::int) * interval '1 month'`);
  for (let i = 0; i < 4; i++) comment('Fresh', `interval '${i + 1} minutes'`, `and a.name = 'Boulder 3'`);
  sql(`insert into public.stokes_seen values (${id('many')}, now() - interval '1 hour')`);

  // 120 people gave the newest one a fist bump, long ago.
  sql(`with people as (insert into auth.users (id, email) select gen_random_uuid(), 'b' || i || '+${t}@example.com' from generate_series(1, 120) i returning id) select count(*) from people;
    update public.profiles p set display_name = 'Fan ' || substring(u.email from '^b([0-9]+)') || ' ${t}' from auth.users u where u.id = p.id and u.email like 'b%+${t}@example.com';
    insert into public.fist_bumps (user_id, achievement_id, created_at) select u.id, a.id, now() - interval '1 year' - substring(u.email from '^b([0-9]+)')::int * interval '1 minute'
      from auth.users u, public.achievements a where u.email like 'b%+${t}@example.com' and a.user_id = ${id('many')} and a.name = 'Boulder 3'`);

  await page.goto('/#/friends/stokes');
  await page.reload();
  const cards = page.locator('.card');
  await expect(cards).toHaveCount(20);
  await expect(cards.first()).toContainText('Boulder 3');
  await expect(cards.first()).toContainText('(new)');
  await expect(page.locator('.card.new')).toHaveCount(1);
  await expect(cards.nth(1)).toContainText('Boulder 25');
  await page.screenshot({ path: 'test-results/n-many.png' });
  // One line on the card, everyone in a window of their own, 50 at a time.
  await cards.first().getByRole('button', { name: `From Fan 1 ${t}, Fan 2 ${t} and 118 others` }).click();
  const who = cards.first().getByRole('dialog', { name: 'Fist bumps' });
  await expect(who.getByText('120 fist bumps')).toBeVisible();
  await expect(who.locator('.person')).toHaveCount(50);
  await page.screenshot({ path: 'test-results/n-who.png' });
  await who.getByRole('button', { name: 'Show more' }).click();
  await expect(who.locator('.person')).toHaveCount(100);
  await who.getByRole('button', { name: 'Show more' }).click();
  await expect(who.locator('.person')).toHaveCount(120);
  await expect(who.getByRole('button', { name: 'Show more' })).toHaveCount(0);
  await who.getByRole('button', { name: 'Close' }).click();
  await expect(cards.first().getByText('Fresh')).toHaveCount(3); // the last 3 of 5
  await cards.first().getByRole('button', { name: 'Show 2 earlier' }).click();
  await expect(cards.first().getByText('Fresh')).toHaveCount(4);
  await page.getByRole('button', { name: 'Show older' }).click();
  await expect(cards).toHaveCount(25);
  await expect(page.getByRole('button', { name: 'Show older' })).toHaveCount(0);
  await expect(cards.last()).toContainText('Boulder 1');
});
