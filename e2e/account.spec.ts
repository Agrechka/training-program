import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';
import { befriend, signUp, signUpWithBlock, sql } from './helpers.ts';

test('download my data, then delete my account', async ({ browser }) => {
  const t = Date.now();
  const email = `gone+${t}@example.com`, friend = `stays+${t}@example.com`;
  const page = await (await browser.newContext()).newPage();
  const other = await (await browser.newContext()).newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await signUpWithBlock(page, email, 'My secret goal');
  await signUpWithBlock(other, friend, 'Goal of the friend');
  const uid = sql(`select id from auth.users where email = '${email}'`);
  sql(`update public.profiles set display_name = 'Gone ${t}' where id = '${uid}'`);
  befriend(email, friend);

  await page.locator('.card', { hasText: 'Max hangs' }).first().locator('button.body').click();
  await page.getByRole('button', { name: 'RPE 7', exact: true }).click();
  await expect(page.getByText(/waiting to sync/)).toHaveCount(0);
  await page.goto('/#/exercises');
  await page.getByRole('button', { name: /New exercise|Create/ }).first().click();
  await page.getByLabel('Name', { exact: true }).fill(`Photo move ${t}`);
  for (const name of ['Sets', 'Reps', 'Weight']) await page.getByRole('button', { name, exact: true }).click();
  await page.getByLabel('Image').setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: await page.screenshot() });
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('.card', { hasText: `Photo move ${t}` })).toBeVisible();
  const photoCount = () => sql(`select count(*) from storage.objects where bucket_id = 'exercise-images' and name like '${uid}/%'`);
  expect(photoCount()).toBe('1');

  await page.goto('/#/picture');
  await page.locator('input[type=file]').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: await page.screenshot() });
  await expect(page).toHaveURL(/#\/profile$/);
  const wait = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download my data' }).click();
  const file = await wait;
  expect(file.suggestedFilename()).toMatch(/^GetStrong data .*\.zip$/);
  await file.saveAs('test-results/data.zip');
  const zip = unzipSync(readFileSync('test-results/data.zip'));
  expect(Object.keys(zip).filter((n) => /^photos\/.+\.jpg$/.test(n))).toHaveLength(1);
  expect(zip['my profile picture.jpg']).toBeTruthy();
  const data = JSON.parse(strFromU8(zip['data.json']));
  expect(data.account.email).toBe(email);
  expect(data.training_programs[0].goal).toBe('My secret goal');
  expect(data.logs).toHaveLength(1);
  expect(strFromU8(unzipSync(zip['Training log.xlsx'])['xl/sharedStrings.xml'])).toContain('Max hangs');

  await page.getByRole('button', { name: 'Delete my account' }).click();
  await expect(page.getByRole('button', { name: 'Delete everything' })).toBeDisabled();
  await page.getByLabel('Type DELETE to confirm').fill('delete');
  await page.screenshot({ path: 'test-results/a-delete.png', fullPage: true });
  await page.getByRole('button', { name: 'Delete everything' }).click();
  await expect(page.getByLabel('Email')).toBeVisible();
  expect(sql(`select (select count(*) from auth.users where id = '${uid}') + (select count(*) from public.profiles where id = '${uid}') + (select count(*) from public.allowed_emails where email = '${email}')`)).toBe('0');
  expect(photoCount()).toBe('0');
  expect(sql(`select count(*) from storage.objects where bucket_id = 'profile-photos' and name like '${uid}/%'`)).toBe('0');
  expect(await page.evaluate(() => localStorage.length)).toBe(0);

  // The friend keeps their own training, without them.
  await other.goto('/#/friends/list');
  await expect(other.getByRole('heading', { name: 'My friends' })).toBeVisible();
  await expect(other.getByText(`Gone ${t}`)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('people can report a problem or write, also when they can’t log in', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Trouble logging in?' })).toHaveAttribute('href', /^mailto:.*login/);
  await page.screenshot({ path: 'test-results/h-login.png' });
  const email = `help+${Date.now()}@example.com`;
  await signUp(page, email);
  await page.goto('/#/profile');
  const help = page.getByLabel('Help and contact');
  await expect(help.getByRole('link', { name: 'Report a problem' })).toHaveAttribute('href', '#/report'); // a page in the app, not an email
  await expect(help.getByRole('link', { name: 'Share your thoughts' })).toHaveAttribute('href', '#/message');
  await expect(help.getByRole('link', { name: 'Support GetStrong' })).toHaveAttribute('href', /^https:/);
  await help.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: 'test-results/h-contact.png' });
  // A tap is counted (decision 2026-12-18-count-taps), and Ko-fi opens in a new tab (not loaded here).
  await page.context().route(/ko-fi\.com/, (r) => r.abort());
  const tab = page.waitForEvent('popup');
  await help.getByRole('link', { name: 'Support GetStrong' }).click();
  await (await tab).close();
  const taps = (name: string) => sql(`select count(*) from public.taps t join auth.users u on u.id = t.user_id where u.email = '${email}' and t.name = '${name}'`);
  await expect.poll(() => taps('support')).toBe('1');
  expect(Number(taps('screen:profile'))).toBeGreaterThan(0); // screens opened are counted too, by name
});
