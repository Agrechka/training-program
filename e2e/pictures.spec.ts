import { expect, test } from '@playwright/test';
import { befriend, signUp, signUpWithBlock, sql } from './helpers.ts';

test('pick a character or a photo, and friends see it in the Feed', async ({ browser }) => {
  const t = Date.now();
  const email = `pic+${t}@example.com`, friend = `picfriend+${t}@example.com`;
  const page = await (await browser.newContext()).newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await signUpWithBlock(page, email, 'Picture goal');
  const uid = sql(`select id from auth.users where email = '${email}'`);
  sql(`update public.profiles set display_name = 'Pic ${t}' where id = '${uid}'`);
  const photos = () => sql(`select count(*) from storage.objects where bucket_id = 'profile-photos' and name like '${uid}/%'`);

  // A character, as a bald man with a gray beard.
  await page.goto('/#/profile');
  await page.getByRole('button', { name: 'Change my picture' }).click();
  await page.getByRole('button', { name: 'Man', exact: true }).click();
  await page.getByRole('button', { name: /Pro Climber/ }).click();
  await expect(page.getByText('Red Bull cap on')).toBeVisible();
  await page.getByRole('button', { name: 'gray hair' }).click();
  await expect(page.getByText('tap it again to go bald')).toBeVisible();
  // Tapping his colour again makes him bald; the beard keeps the colour.
  await page.getByRole('button', { name: 'gray hair' }).click();
  await expect(page.getByRole('button', { name: 'gray hair' })).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByText('bald: tap a colour for hair again')).toBeVisible();
  await page.screenshot({ path: 'test-results/p-picker.png', fullPage: true });
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page).toHaveURL(/#\/profile$/);
  expect(JSON.parse(sql(`select avatar from public.profiles where id = '${uid}'`))).toMatchObject({ theme: 'elite', who: 'm', hairc: 'gray', hair: 'bald' });

  // Then my own photo, which replaces it; then a character again, which deletes the photo.
  await page.getByRole('button', { name: 'Change my picture' }).click();
  // Dragged and dropped onto the screen, as on a computer.
  const png = (await page.screenshot()).toString('base64');
  const drag = await page.evaluateHandle((b64) => {
    const dt = new DataTransfer();
    dt.items.add(new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], 'me.png', { type: 'image/png' }));
    return dt;
  }, png);
  await page.dispatchEvent('main', 'dragover', { dataTransfer: drag });
  await expect(page.getByRole('button', { name: 'Drop your photo here' })).toBeVisible();
  await page.dispatchEvent('main', 'drop', { dataTransfer: drag });
  await expect(page).toHaveURL(/#\/profile$/);
  expect(photos()).toBe('1');
  await page.reload();
  await expect(page.locator('.me img')).toBeVisible();
  await page.getByRole('button', { name: 'Change my picture' }).click();
  await page.getByRole('button', { name: /Gumby/ }).click();
  // A tap on the character's line under the picture writes my own mantra in its place.
  await page.getByRole('button', { name: 'Write my mantra' }).click();
  await expect(page.getByLabel('My mantra', { exact: true })).toBeFocused();
  await expect(page.getByLabel('My mantra', { exact: true })).toHaveAttribute('placeholder', /Falls off the warm-up/);
  await page.getByLabel('My mantra', { exact: true }).fill('  Crimp   hard, rest harder  ');
  await page.screenshot({ path: 'test-results/p-mantra-writing.png' });
  await page.getByLabel('My mantra', { exact: true }).press('Enter');
  await expect(page.getByLabel('My mantra', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Write my mantra' })).toContainText('Crimp hard, rest harder');
  await page.screenshot({ path: 'test-results/p-mantra.png' });
  // The big picture opens full screen here too, with the mantra not saved yet.
  await page.getByRole('button', { name: 'See the picture' }).click();
  await expect(page.getByRole('dialog').getByText('Crimp hard, rest harder')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page).toHaveURL(/#\/profile$/);
  expect(photos()).toBe('0');
  expect(sql(`select coalesce(photo_path, 'none') || ' ' || (avatar->>'theme') || ' ' || mantra from public.profiles where id = '${uid}'`)).toBe('none gumby Crimp hard, rest harder');
  // The mantra can also be changed right on Profile, by tapping it.
  await page.getByRole('button', { name: 'Write my mantra' }).click();
  await page.getByLabel('My mantra', { exact: true }).fill('Send it, then rest');
  await page.getByLabel('My mantra', { exact: true }).press('Enter');
  await expect(page.getByRole('button', { name: 'Write my mantra' })).toContainText('Send it, then rest');
  await expect.poll(() => sql(`select mantra from public.profiles where id = '${uid}'`)).toBe('Send it, then rest');
  await page.screenshot({ path: 'test-results/p-profile.png' });

  // A friend sees one card for the day, with the picture and the name first.
  await page.goto('/');
  // Home starts with my picture, name and mantra; a tap opens Profile.
  await expect(page.locator('.me')).toContainText(`Pic ${t}`);
  await expect(page.locator('.me')).toContainText('Send it, then rest');
  await page.screenshot({ path: 'test-results/p-home.png' });
  await page.locator('.card', { hasText: 'Max hangs' }).first().locator('button.body').click();
  await page.getByRole('button', { name: 'RPE 7', exact: true }).click();
  await expect(page.getByText(/waiting to sync/)).toHaveCount(0);
  const other = await (await browser.newContext()).newPage();
  await signUp(other, friend);
  befriend(email, friend);
  await other.goto('/#/friends');
  const card = other.locator('.card', { hasText: `Pic ${t}` });
  await expect(card.locator('.who svg')).toBeVisible();
  await card.getByRole('button', { name: /Max hangs/ }).click();
  await expect(card.getByText(/RPE 7/)).toBeVisible();
  await other.screenshot({ path: 'test-results/p-feed.png' });

  // On their page, a tap on the picture shows it full screen, with the mantra in place of the character's line.
  await card.locator('.who').click();
  await expect(other.locator('.head')).toContainText('Send it, then rest'); // their mantra under their name
  await other.screenshot({ path: 'test-results/p-person.png' });
  await other.getByRole('button', { name: `See Pic ${t}’s picture` }).click();
  const full = other.getByRole('dialog', { name: `Pic ${t}` });
  await expect(full.getByText('The Gumby')).toBeVisible();
  await expect(full.getByText('Send it, then rest')).toBeVisible();
  await expect(full.getByText(/Falls off the warm-up/)).toHaveCount(0);
  await other.screenshot({ path: 'test-results/p-full.png' });
  await full.getByRole('button', { name: 'Close' }).click();
  await expect(full).toHaveCount(0);

  // Another character brings its own line back in place of my mantra.
  await page.goto('/#/picture');
  await page.getByRole('button', { name: /Van Bum/ }).click();
  await expect(page.getByRole('button', { name: 'Write my mantra' })).not.toContainText('Send it');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page).toHaveURL(/#\/profile$/);
  expect(sql(`select coalesce(mantra, 'none') from public.profiles where id = '${uid}'`)).toBe('none');
  expect(errors).toEqual([]);
});
