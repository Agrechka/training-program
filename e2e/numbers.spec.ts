import { expect, test } from '@playwright/test';
import { signUp, signUpWithBlock, sql } from './helpers.ts';

// The owner's Numbers (decision 2026-12-18-owner-numbers): live, for the founder alone, without her accounts.
// A founder left behind asks every new person to be friends, which breaks the friends tests.
test.afterAll(() => { sql(`delete from public.founder f using auth.users u where u.id = f.user_id and u.email like 'nboss+%'`); });

test('the founder sees live numbers without her own accounts; nobody else sees them', async ({ page, browser }) => {
  const t = `${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
  // A friend with a block, who taps Support.
  await signUpWithBlock(page, `nfriend+${t}@example.com`, 'Goal');
  await page.goto('/#/profile');
  await expect(page.getByRole('link', { name: 'Numbers' })).toHaveCount(0);
  await page.goto('/#/numbers');
  await expect(page.getByText('Only the owner sees this page.')).toBeVisible();
  sql(`insert into public.taps (user_id, name) select id, 'support' from auth.users where email = 'nfriend+${t}@example.com'`);

  const boss = await (await browser.newContext({ ...test.info().project.use })).newPage();
  await signUp(boss, `nboss+${t}@example.com`);
  const id = sql(`select id from auth.users where email = 'nboss+${t}@example.com'`);
  sql(`delete from public.founder; insert into public.founder values ('${id}')`);
  sql(`insert into public.taps (user_id, name) values ('${id}', 'support')`); // hers: not counted
  const before = Number(sql(`select count(*) from public.taps where name = 'support' and user_id <> '${id}'`));
  await boss.goto('/#/profile');
  await boss.getByRole('link', { name: 'Numbers' }).click();
  await expect(boss.getByRole('heading', { name: 'Numbers' })).toBeVisible();
  await expect(boss.getByText(/^Live, without your/)).toBeVisible();
  const users = Number(sql(`select count(*) from auth.users`)) - 1 - Number(sql(`select count(*) from public.not_counted`));
  await expect(boss.locator('.tile').nth(1)).toContainText(`${users}`);
  await expect(boss.locator('.list dt', { hasText: 'Support GetStrong' }).locator('xpath=following-sibling::dd[1]')).toContainText(`${before}`);
  await boss.locator('.days .col').last().click();
  await expect(boss.locator('.detail')).toContainText('opened');
  await boss.screenshot({ path: 'test-results/numbers.png', fullPage: true });
});
